/**
 * AdminService — dashboard summary, customers ki list aur coupons.
 */
import type { Coupon } from "../generated/prisma/client";
import { toAdminOrderDto } from "../models/order.model";
import { toUserDto } from "../models/user.model";
import type { BookRepository } from "../repositories/BookRepository";
import type { CouponRepository } from "../repositories/CouponRepository";
import type { InventoryRepository } from "../repositories/InventoryRepository";
import type { OrderRepository } from "../repositories/OrderRepository";
import type { PaymentRepository } from "../repositories/PaymentRepository";
import type { UserRepository } from "../repositories/UserRepository";
import { AppError } from "../utils/AppError";
import { buildPaginationMeta } from "../utils/apiResponse";
import { formatMoney } from "../utils/money";
import type { CreateCouponInput, UpdateCouponInput } from "../validators/commerce.validators";

export interface CouponDto {
  id: string;
  code: string;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: string;
  minimumOrderAmount: string;
  maxDiscountAmount: string | null;
  startsAt: string;
  expiresAt: string;
  usageLimit: number | null;
  isActive: boolean;
  timesUsed?: number;
}

function toCouponDto(coupon: Coupon, timesUsed?: number): CouponDto {
  return {
    id: coupon.id,
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: formatMoney(coupon.discountValue),
    minimumOrderAmount: formatMoney(coupon.minimumOrderAmount),
    maxDiscountAmount: coupon.maxDiscountAmount === null ? null : formatMoney(coupon.maxDiscountAmount),
    startsAt: coupon.startsAt.toISOString(),
    expiresAt: coupon.expiresAt.toISOString(),
    usageLimit: coupon.usageLimit,
    isActive: coupon.isActive,
    ...(timesUsed !== undefined ? { timesUsed } : {}),
  };
}

export class AdminService {
  constructor(
    private readonly books: BookRepository,
    private readonly users: UserRepository,
    private readonly orders: OrderRepository,
    private readonly payments: PaymentRepository,
    private readonly inventory: InventoryRepository,
    private readonly coupons: CouponRepository,
  ) {}

  /** Dashboard ke saare numbers. Sab kuch database ke asli records se — kuch bhi hardcoded nahi. */
  async getDashboard() {
    const [bookCounts, totalCustomers, ordersByStatus, salesTotal, stockAlerts, lowStockBooks, recentOrders] =
      await Promise.all([
        this.books.countByStatus(),
        this.users.countCustomers(),
        this.orders.countByStatus(),
        this.payments.sumSuccessful(),
        this.inventory.countStockAlerts(),
        this.inventory.findLowStock(8),
        this.orders.findRecent(6),
      ]);

    const totalOrders = Object.values(ordersByStatus).reduce((sum, count) => sum + count, 0);

    return {
      totals: {
        books: bookCounts.ACTIVE + bookCounts.DRAFT + bookCounts.ARCHIVED,
        publishedBooks: bookCounts.ACTIVE,
        customers: totalCustomers,
        orders: totalOrders,
        // "Sales" = sirf verified (SUCCESS) payments ka total.
        sales: formatMoney(salesTotal ?? 0),
      },
      ordersByStatus,
      stock: stockAlerts,
      lowStockBooks: lowStockBooks.map((row) => ({
        bookId: row.bookId,
        title: row.title,
        authorName: row.authorName,
        availableStock: Math.max(0, row.quantityOnHand - row.quantityReserved),
        reorderLevel: row.reorderLevel,
      })),
      recentOrders: recentOrders.map(toAdminOrderDto),
    };
  }

  async listCustomers(options: { search?: string | undefined; page: number; limit: number }) {
    const { items, total } = await this.users.listCustomers({
      page: options.page,
      limit: options.limit,
      ...(options.search ? { search: options.search } : {}),
    });
    return {
      items: items.map((user) => ({
        ...toUserDto(user),
        accountStatus: user.accountStatus,
        orderCount: user._count.orders,
      })),
      meta: buildPaginationMeta(options.page, options.limit, total),
    };
  }

  // ───────────────────────────── Coupons ─────────────────────────────

  async listCoupons(): Promise<CouponDto[]> {
    const rows = await this.coupons.list();
    return rows.map((row) => toCouponDto(row, row._count.orders));
  }

  async createCoupon(input: CreateCouponInput): Promise<CouponDto> {
    if (await this.coupons.findByCode(input.code)) {
      throw AppError.conflict("A coupon with this code already exists.", "COUPON_EXISTS");
    }
    return toCouponDto(await this.coupons.create(input));
  }

  async updateCoupon(couponId: string, input: UpdateCouponInput): Promise<CouponDto> {
    const existing = await this.coupons.findById(couponId);
    if (!existing) throw AppError.notFound("Coupon not found.", "COUPON_NOT_FOUND");

    return toCouponDto(await this.coupons.update(couponId, input));
  }
}
