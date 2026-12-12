/**
 * PaymentRepository — `payments` table.
 * Yahan sirf gateway ke reference IDs aur status save hote hain. Card number, CVV, UPI PIN kabhi nahi.
 */
import type { Db } from "../config/prisma";
import type { Payment, PaymentMethod, PaymentStatus, Prisma } from "../generated/prisma/client";

export interface CreatePaymentData {
  orderId: string;
  provider: string | null;
  providerPaymentId: string | null;
  paymentMethod: PaymentMethod;
  amount: Prisma.Decimal;
  status: PaymentStatus;
}

export class PaymentRepository {
  constructor(private readonly db: Db) {}

  create(data: CreatePaymentData, db: Db = this.db): Promise<Payment> {
    return db.payment.create({ data });
  }

  findLatestForOrder(orderId: string, db: Db = this.db): Promise<Payment | null> {
    return db.payment.findFirst({ where: { orderId }, orderBy: { createdAt: "desc" } });
  }

  findByProviderPaymentId(providerPaymentId: string, db: Db = this.db): Promise<Payment | null> {
    return db.payment.findUnique({ where: { providerPaymentId } });
  }

  update(
    id: string,
    data: { status: PaymentStatus; paidAt?: Date | null; gatewayResponseRef?: string | null },
    db: Db = this.db,
  ): Promise<Payment> {
    return db.payment.update({ where: { id }, data });
  }

  /** Order ke saare payments jinka status `from` hai unhe `to` kar do. */
  async updateStatusForOrder(
    orderId: string,
    from: PaymentStatus[],
    to: PaymentStatus,
    extra: { paidAt?: Date; gatewayResponseRef?: string },
    db: Db,
  ): Promise<void> {
    await db.payment.updateMany({ where: { orderId, status: { in: from } }, data: { status: to, ...extra } });
  }

  /** Verified (SUCCESS) payments ka total — dashboard ki "Total Sales". */
  async sumSuccessful(): Promise<Prisma.Decimal | null> {
    const result = await this.db.payment.aggregate({ where: { status: "SUCCESS" }, _sum: { amount: true } });
    return result._sum.amount;
  }
}
