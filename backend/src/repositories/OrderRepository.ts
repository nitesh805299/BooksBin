/**
 * OrderRepository — `orders`, `order_items` aur `order_status_history` tables.
 */
import type { Db } from "../config/prisma";
import type { OrderStatus, PaymentMethod, Prisma } from "../generated/prisma/client";

const orderInclude = {
  items: { include: { book: { select: { coverImageUrl: true, authorName: true } } } },
  payments: { orderBy: { createdAt: "desc" } },
  statusHistory: { orderBy: { createdAt: "asc" } },
} satisfies Prisma.OrderInclude;

export type OrderRecord = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

const adminOrderInclude = {
  ...orderInclude,
  user: { select: { id: true, fullName: true, email: true, phone: true } },
} satisfies Prisma.OrderInclude;

export type AdminOrderRecord = Prisma.OrderGetPayload<{ include: typeof adminOrderInclude }>;

export interface CreateOrderData {
  orderNumber: string;
  userId: string;
  addressId: string;
  couponId: string | null;
  shippingRecipient: string;
  shippingPhone: string;
  shippingAddress: Prisma.InputJsonValue;
  subtotal: Prisma.Decimal;
  discountAmount: Prisma.Decimal;
  shippingAmount: Prisma.Decimal;
  taxAmount: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
  paymentMethod: PaymentMethod;
  items: {
    bookId: string;
    bookTitleSnapshot: string;
    isbnSnapshot: string | null;
    quantity: number;
    unitPrice: Prisma.Decimal;
    lineTotal: Prisma.Decimal;
  }[];
}

export class OrderRepository {
  constructor(private readonly db: Db) {}

  /** Order header + saari item lines + pehli status-history entry, ek saath. */
  create(data: CreateOrderData, db: Db): Promise<OrderRecord> {
    const { items, ...header } = data;
    return db.order.create({
      data: {
        ...header,
        orderStatus: "PENDING",
        items: { create: items },
        statusHistory: { create: { oldStatus: null, newStatus: "PENDING", note: "Order placed" } },
      },
      include: orderInclude,
    });
  }

  findById(id: string, db: Db = this.db): Promise<OrderRecord | null> {
    return db.order.findUnique({ where: { id }, include: orderInclude });
  }

  /** Sirf tabhi milta hai jab order isi user ka ho. */
  findForUser(id: string, userId: string): Promise<OrderRecord | null> {
    return this.db.order.findFirst({ where: { id, userId }, include: orderInclude });
  }

  findAdminById(id: string): Promise<AdminOrderRecord | null> {
    return this.db.order.findUnique({ where: { id }, include: adminOrderInclude });
  }

  async listForUser(userId: string, page: number, limit: number) {
    const where = { userId };
    const [items, total] = await Promise.all([
      this.db.order.findMany({
        where,
        include: orderInclude,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.db.order.count({ where }),
    ]);
    return { items, total };
  }

  async listAll(options: { status?: OrderStatus | undefined; search?: string | undefined; page: number; limit: number }) {
    const where: Prisma.OrderWhereInput = {
      ...(options.status ? { orderStatus: options.status } : {}),
      ...(options.search
        ? {
            OR: [
              { orderNumber: { contains: options.search, mode: "insensitive" } },
              { shippingRecipient: { contains: options.search, mode: "insensitive" } },
              { user: { email: { contains: options.search, mode: "insensitive" } } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.db.order.findMany({
        where,
        include: adminOrderInclude,
        orderBy: { createdAt: "desc" },
        skip: (options.page - 1) * options.limit,
        take: options.limit,
      }),
      this.db.order.count({ where }),
    ]);
    return { items, total };
  }

  /**
   * Order ki row ko transaction ke andar LOCK karta hai. Isse do log (ya customer aur
   * payment webhook) ek hi order ka status ek saath nahi badal sakte.
   */
  async lockById(id: string, db: Db): Promise<void> {
    await db.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`;
  }

  async updateStatus(
    id: string,
    change: { oldStatus: OrderStatus; newStatus: OrderStatus; note?: string | null; changedBy?: string | null },
    db: Db,
  ): Promise<void> {
    await db.order.update({
      where: { id },
      data: {
        orderStatus: change.newStatus,
        statusHistory: {
          create: {
            oldStatus: change.oldStatus,
            newStatus: change.newStatus,
            note: change.note ?? null,
            changedBy: change.changedBy ?? null,
          },
        },
      },
    });
  }

  /** Online orders jo PENDING hain aur `olderThan` se pehle bane the (payment nahi aaya). */
  findStalePendingOnlineOrders(olderThan: Date) {
    return this.db.order.findMany({
      where: { paymentMethod: "ONLINE", orderStatus: "PENDING", createdAt: { lt: olderThan } },
      select: { id: true },
      take: 50,
    });
  }

  /** Kya is user ka koi DELIVERED order hai jisme yeh book thi? (Verified purchase) */
  async hasDeliveredPurchase(userId: string, bookId: string): Promise<boolean> {
    const count = await this.db.orderItem.count({
      where: { bookId, order: { userId, orderStatus: "DELIVERED" } },
    });
    return count > 0;
  }

  /** Diye gaye users mein se kin-kin ne yeh book kharidi aur receive ki hai. */
  async findVerifiedBuyers(bookId: string, userIds: string[]): Promise<Set<string>> {
    if (userIds.length === 0) return new Set();
    const rows = await this.db.order.findMany({
      where: { userId: { in: userIds }, orderStatus: "DELIVERED", items: { some: { bookId } } },
      select: { userId: true },
      distinct: ["userId"],
    });
    return new Set(rows.map((row) => row.userId));
  }

  async countByStatus(): Promise<Record<OrderStatus, number>> {
    const rows = await this.db.order.groupBy({ by: ["orderStatus"], _count: { _all: true } });
    const counts = {
      PENDING: 0,
      CONFIRMED: 0,
      PROCESSING: 0,
      SHIPPED: 0,
      OUT_FOR_DELIVERY: 0,
      DELIVERED: 0,
      CANCELLED: 0,
      RETURNED: 0,
      REFUNDED: 0,
    } satisfies Record<OrderStatus, number>;
    for (const row of rows) counts[row.orderStatus] = row._count._all;
    return counts;
  }

  findRecent(limit: number): Promise<AdminOrderRecord[]> {
    return this.db.order.findMany({ include: adminOrderInclude, orderBy: { createdAt: "desc" }, take: limit });
  }
}
