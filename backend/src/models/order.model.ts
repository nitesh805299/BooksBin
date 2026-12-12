/**
 * Order model: API shape + order status ke rules (kaunsa status kiske baad aa sakta hai).
 */
import type { OrderStatus, PaymentStatus } from "../generated/prisma/client";
import type { AdminOrderRecord, OrderRecord } from "../repositories/OrderRepository";
import { formatMoney } from "../utils/money";

/**
 * Allowed status transitions.
 * Jaise: DELIVERED order ko wapas PROCESSING nahi kar sakte.
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["OUT_FOR_DELIVERY", "DELIVERED"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: ["RETURNED"],
  CANCELLED: ["REFUNDED"],
  RETURNED: ["REFUNDED"],
  REFUNDED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

/** Customer khud sirf dispatch se pehle cancel kar sakta hai. */
export const CUSTOMER_CANCELLABLE: readonly OrderStatus[] = ["PENDING", "CONFIRMED"];

export interface ShippingAddressSnapshot {
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface OrderDto {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: "ONLINE" | "COD";
  paymentStatus: PaymentStatus | null;
  subtotal: string;
  discountAmount: string;
  shippingAmount: string;
  taxAmount: string;
  totalAmount: string;
  shippingRecipient: string;
  shippingPhone: string;
  shippingAddress: ShippingAddressSnapshot;
  placedAt: string;
  itemCount: number;
  canCancel: boolean;
  canPay: boolean;
  items: {
    id: string;
    bookId: string;
    title: string;
    authorName: string | null;
    isbn: string | null;
    coverImageUrl: string | null;
    quantity: number;
    unitPrice: string;
    lineTotal: string;
  }[];
  statusHistory: { oldStatus: OrderStatus | null; newStatus: OrderStatus; note: string | null; at: string }[];
}

export function toOrderDto(order: OrderRecord): OrderDto {
  const latestPayment = order.payments[0] ?? null;
  const paymentStatus = latestPayment?.status ?? null;

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.orderStatus,
    paymentMethod: order.paymentMethod,
    paymentStatus,
    subtotal: formatMoney(order.subtotal),
    discountAmount: formatMoney(order.discountAmount),
    shippingAmount: formatMoney(order.shippingAmount),
    taxAmount: formatMoney(order.taxAmount),
    totalAmount: formatMoney(order.totalAmount),
    shippingRecipient: order.shippingRecipient,
    shippingPhone: order.shippingPhone,
    shippingAddress: order.shippingAddress as unknown as ShippingAddressSnapshot,
    placedAt: order.placedAt.toISOString(),
    itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
    canCancel: CUSTOMER_CANCELLABLE.includes(order.orderStatus),
    canPay: order.paymentMethod === "ONLINE" && order.orderStatus === "PENDING" && paymentStatus !== "SUCCESS",
    items: order.items.map((item) => ({
      id: item.id,
      bookId: item.bookId,
      // Title aur price order ke time ka snapshot hain — catalogue badalne se yeh nahi badalte.
      title: item.bookTitleSnapshot,
      authorName: item.book.authorName,
      isbn: item.isbnSnapshot,
      coverImageUrl: item.book.coverImageUrl,
      quantity: item.quantity,
      unitPrice: formatMoney(item.unitPrice),
      lineTotal: formatMoney(item.lineTotal),
    })),
    statusHistory: order.statusHistory.map((entry) => ({
      oldStatus: entry.oldStatus,
      newStatus: entry.newStatus,
      note: entry.note,
      at: entry.createdAt.toISOString(),
    })),
  };
}

export interface AdminOrderDto extends OrderDto {
  customer: { id: string; fullName: string; email: string; phone: string | null };
  allowedNextStatuses: readonly OrderStatus[];
}

export function toAdminOrderDto(order: AdminOrderRecord): AdminOrderDto {
  return {
    ...toOrderDto(order),
    customer: order.user,
    allowedNextStatuses: ORDER_TRANSITIONS[order.orderStatus],
  };
}
