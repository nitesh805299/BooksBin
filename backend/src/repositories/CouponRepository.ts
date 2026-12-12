/**
 * CouponRepository — `coupons` table.
 */
import type { Db } from "../config/prisma";
import type { Coupon, DiscountType } from "../generated/prisma/client";
import type { DecimalInput } from "../utils/money";

export interface CouponData {
  code: string;
  discountType: DiscountType;
  discountValue: DecimalInput;
  minimumOrderAmount?: DecimalInput;
  maxDiscountAmount?: DecimalInput | null;
  startsAt: Date;
  expiresAt: Date;
  usageLimit?: number | null;
  isActive?: boolean;
}

export class CouponRepository {
  constructor(private readonly db: Db) {}

  findByCode(code: string, db: Db = this.db): Promise<Coupon | null> {
    return db.coupon.findUnique({ where: { code } });
  }

  findById(id: string): Promise<Coupon | null> {
    return this.db.coupon.findUnique({ where: { id } });
  }

  /**
   * Transaction ke andar coupon ki row ko LOCK karta hai (SELECT ... FOR UPDATE).
   * Jab tak yeh transaction khatam nahi hoti, koi doosra checkout isi coupon ko
   * lock nahi kar sakta. Isse "usage limit 100" wala coupon 101 baar use nahi ho sakta.
   */
  async lockById(id: string, db: Db): Promise<void> {
    await db.$queryRaw`SELECT id FROM coupons WHERE id = ${id}::uuid FOR UPDATE`;
  }

  /** Yeh coupon kitne (non-cancelled) orders mein lag chuka hai. */
  countUsage(couponId: string, db: Db = this.db): Promise<number> {
    return db.order.count({ where: { couponId, orderStatus: { not: "CANCELLED" } } });
  }

  list() {
    return this.db.coupon.findMany({
      orderBy: { expiresAt: "desc" },
      include: { _count: { select: { orders: true } } },
    });
  }

  create(data: CouponData): Promise<Coupon> {
    return this.db.coupon.create({ data });
  }

  update(id: string, data: Partial<CouponData>): Promise<Coupon> {
    return this.db.coupon.update({ where: { id }, data });
  }
}
