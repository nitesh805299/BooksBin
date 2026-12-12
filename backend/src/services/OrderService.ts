/**
 * OrderService — checkout, order banana, status badalna aur stock ko sahi rakhna.
 *
 * ── Stock policy (is project ke liye chuni gayi) ──
 *   1. Order place hote hi  -> copies RESERVE hoti hain   (quantity_reserved badhta hai)
 *   2. Order CONFIRMED      -> copies sach mein BIK jaati hain (on_hand aur reserved dono ghatte hain)
 *        • COD order: Admin confirm karta hai
 *        • Online order: payment verify hote hi apne aap confirm hota hai
 *   3. Cancel (confirm se pehle)  -> reservation wapas free
 *   4. Cancel (confirm ke baad, dispatch se pehle) -> copies wapas stock mein
 *   5. RETURNED -> stock apne aap nahi badhta; Admin book check karke manually jodta hai
 *
 * Har stock badlaav database transaction ke andar hota hai aur inventory_movements mein likha jata hai.
 */
import { env } from "../config/env";
import type { Db, TransactionRunner } from "../config/prisma";
import type { OrderStatus } from "../generated/prisma/client";
import { cartItemIssue } from "../models/cart.model";
import {
  type AdminOrderDto,
  CUSTOMER_CANCELLABLE,
  type OrderDto,
  type ShippingAddressSnapshot,
  canTransition,
  toAdminOrderDto,
  toOrderDto,
} from "../models/order.model";
import type { AddressRepository } from "../repositories/AddressRepository";
import type { CartRepository } from "../repositories/CartRepository";
import type { InventoryRepository } from "../repositories/InventoryRepository";
import type { OrderRecord, OrderRepository } from "../repositories/OrderRepository";
import type { PaymentRepository } from "../repositories/PaymentRepository";
import type { AuthUser } from "../types/auth";
import { AppError } from "../utils/AppError";
import { type PaginationMeta, buildPaginationMeta } from "../utils/apiResponse";
import { generateOrderNumber, generateProviderPaymentId } from "../utils/identifiers";
import { formatMoney, money } from "../utils/money";
import type { PlaceOrderInput } from "../validators/commerce.validators";
import type { NotificationService } from "./NotificationService";
import type { PricingService } from "./PricingService";

export interface OrderPreviewDto {
  items: { bookId: string; title: string; quantity: number; unitPrice: string; lineTotal: string }[];
  subtotal: string;
  discountAmount: string;
  shippingAmount: string;
  taxAmount: string;
  totalAmount: string;
  couponCode: string | null;
  couponError: string | null;
  shippingPolicy: { flatFee: string; freeAbove: string };
  paymentMethods: { cod: boolean; online: boolean };
}

interface TransitionOptions {
  actorId?: string | null;
  note?: string | null;
}

export class OrderService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly carts: CartRepository,
    private readonly addresses: AddressRepository,
    private readonly inventory: InventoryRepository,
    private readonly payments: PaymentRepository,
    private readonly pricing: PricingService,
    private readonly notifications: NotificationService,
    private readonly transaction: TransactionRunner,
  ) {}

  // ───────────────────────────── Checkout ─────────────────────────────

  /** Checkout page ke liye order summary. Kuch save nahi hota — sirf hisaab. */
  async preview(userId: string, couponCode: string | null): Promise<OrderPreviewDto> {
    const cart = await this.carts.getOrCreate(userId);
    const lines = cart.items.filter((item) => cartItemIssue(item) !== "UNAVAILABLE");

    const pricing = await this.pricing.calculate(
      lines.map((item) => ({ unitPrice: money(item.book.sellingPrice), quantity: item.quantity })),
      couponCode,
    );

    return {
      items: lines.map((item) => ({
        bookId: item.bookId,
        title: item.book.title,
        quantity: item.quantity,
        unitPrice: formatMoney(item.book.sellingPrice),
        lineTotal: formatMoney(money(item.book.sellingPrice).times(item.quantity)),
      })),
      subtotal: formatMoney(pricing.subtotal),
      discountAmount: formatMoney(pricing.discountAmount),
      shippingAmount: formatMoney(pricing.shippingAmount),
      taxAmount: formatMoney(pricing.taxAmount),
      totalAmount: formatMoney(pricing.totalAmount),
      couponCode: pricing.coupon?.code ?? null,
      couponError: pricing.couponError,
      shippingPolicy: this.pricing.describeShipping(),
      paymentMethods: { cod: true, online: env.paymentProvider !== "none" },
    };
  }

  /**
   * Order place karna — poore system ka sabse naazuk operation.
   *
   * Sab kuch EK transaction mein hota hai. Agar beech mein kuch bhi fail ho
   * (stock khatam, coupon invalid...), to PostgreSQL sab kuch rollback kar deta hai:
   * na order banta hai, na stock reserve hota hai, na cart khaali hota hai.
   */
  async placeOrder(user: AuthUser, input: PlaceOrderInput): Promise<OrderDto> {
    if (input.paymentMethod === "ONLINE" && env.paymentProvider === "none") {
      throw AppError.badRequest("Online payment is not available right now.", "PAYMENT_METHOD_UNAVAILABLE");
    }

    const order = await this.transaction(async (tx) => {
      // 1. Address isi user ka hona chahiye.
      const address = await this.addresses.findForUser(input.addressId, user.id, tx);
      if (!address) throw AppError.notFound("Delivery address not found.", "ADDRESS_NOT_FOUND");

      // 2. Cart lock karo (double-click se do orders na banein), phir padho.
      await this.carts.lockForUser(user.id, tx);
      const cart = await this.carts.findByUserId(user.id, tx);
      if (!cart || cart.items.length === 0) {
        throw AppError.badRequest("Your bag is empty.", "CART_EMPTY");
      }

      // 3. Har item dobara check karo — cart mein daalne ke baad stock ya status badal sakta hai.
      for (const item of cart.items) {
        const issue = cartItemIssue(item);
        if (issue === "UNAVAILABLE") {
          throw AppError.conflict(`"${item.book.title}" is no longer available. Please remove it from your bag.`, "BOOK_UNAVAILABLE");
        }
        if (issue !== null) {
          throw AppError.conflict(`"${item.book.title}" does not have enough copies in stock.`, "INSUFFICIENT_STOCK", {
            bookId: item.bookId,
          });
        }
      }

      // 4. Total nikalo — database ke current prices se.
      const pricing = await this.pricing.calculate(
        cart.items.map((item) => ({ unitPrice: money(item.book.sellingPrice), quantity: item.quantity })),
        input.couponCode,
        tx,
      );
      if (input.couponCode && pricing.couponError) {
        throw AppError.badRequest(pricing.couponError, "COUPON_INVALID");
      }

      // 5. Stock reserve karo. Yeh "conditional update" hai (InventoryRepository dekho):
      //    agar isi pal kisi aur ne aakhri copy le li, to reserve() false deta hai aur hum rollback kar dete hain.
      for (const item of cart.items) {
        const reserved = await this.inventory.reserve(item.bookId, item.quantity, tx);
        if (!reserved) {
          throw AppError.conflict(`"${item.book.title}" just went out of stock.`, "INSUFFICIENT_STOCK", {
            bookId: item.bookId,
          });
        }
      }

      // 6. Order + items banao. Title, price aur address ka SNAPSHOT save hota hai.
      const shippingAddress: ShippingAddressSnapshot = {
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        country: address.country,
      };

      const created = await this.orders.create(
        {
          orderNumber: generateOrderNumber(),
          userId: user.id,
          addressId: address.id,
          couponId: pricing.coupon?.id ?? null,
          shippingRecipient: address.recipientName,
          shippingPhone: address.phone,
          shippingAddress: { ...shippingAddress },
          subtotal: pricing.subtotal,
          discountAmount: pricing.discountAmount,
          shippingAmount: pricing.shippingAmount,
          taxAmount: pricing.taxAmount,
          totalAmount: pricing.totalAmount,
          paymentMethod: input.paymentMethod,
          items: cart.items.map((item) => ({
            bookId: item.bookId,
            bookTitleSnapshot: item.book.title,
            isbnSnapshot: item.book.isbn13 ?? item.book.isbn10,
            quantity: item.quantity,
            unitPrice: money(item.book.sellingPrice),
            lineTotal: money(item.book.sellingPrice).times(item.quantity),
          })),
        },
        tx,
      );

      // 7. Payment record. COD = PENDING (paisa delivery par aayega). Online = INITIATED (gateway par jaana baaki).
      await this.payments.create(
        {
          orderId: created.id,
          provider: input.paymentMethod === "ONLINE" ? env.paymentProvider : null,
          providerPaymentId: input.paymentMethod === "ONLINE" ? generateProviderPaymentId(env.paymentProvider) : null,
          paymentMethod: input.paymentMethod,
          amount: pricing.totalAmount,
          status: input.paymentMethod === "ONLINE" ? "INITIATED" : "PENDING",
        },
        tx,
      );

      // 8. Cart khaali karo.
      await this.carts.clear(cart.id, tx);

      return this.requireOrder(created.id, tx);
    });

    // Transaction commit hone ke BAAD notification. Notification fail ho to bhi order safe hai.
    this.notifications.orderPlaced(user.email, order.orderNumber, formatMoney(order.totalAmount));

    return toOrderDto(order);
  }

  // ───────────────────────────── Customer ─────────────────────────────

  async listForUser(userId: string, page: number, limit: number): Promise<{ items: OrderDto[]; meta: PaginationMeta }> {
    const { items, total } = await this.orders.listForUser(userId, page, limit);
    return { items: items.map(toOrderDto), meta: buildPaginationMeta(page, limit, total) };
  }

  /** Customer sirf apna order dekh sakta hai. Kisi aur ka order ID dene par 404 milta hai. */
  async getForUser(userId: string, orderId: string): Promise<OrderDto> {
    const order = await this.orders.findForUser(orderId, userId);
    if (!order) throw AppError.notFound("Order not found.", "ORDER_NOT_FOUND");
    return toOrderDto(order);
  }

  async cancelByCustomer(user: AuthUser, orderId: string): Promise<OrderDto> {
    const owned = await this.orders.findForUser(orderId, user.id);
    if (!owned) throw AppError.notFound("Order not found.", "ORDER_NOT_FOUND");

    const order = await this.transaction(async (tx) => {
      const current = await this.lockAndLoad(orderId, tx);
      if (!CUSTOMER_CANCELLABLE.includes(current.orderStatus)) {
        throw AppError.conflict("This order can no longer be cancelled online. Please contact support.", "ORDER_NOT_CANCELLABLE");
      }
      await this.applyTransition(tx, orderId, "CANCELLED", { actorId: user.id, note: "Cancelled by customer" });
      return this.requireOrder(orderId, tx);
    });

    this.notifications.orderStatusChanged(user.email, order.orderNumber, order.orderStatus);
    return toOrderDto(order);
  }

  // ───────────────────────────── Admin ─────────────────────────────

  async listAll(options: { status?: OrderStatus | undefined; search?: string | undefined; page: number; limit: number }) {
    const { items, total } = await this.orders.listAll(options);
    return { items: items.map(toAdminOrderDto), meta: buildPaginationMeta(options.page, options.limit, total) };
  }

  async getForAdmin(orderId: string): Promise<AdminOrderDto> {
    const order = await this.orders.findAdminById(orderId);
    if (!order) throw AppError.notFound("Order not found.", "ORDER_NOT_FOUND");
    return toAdminOrderDto(order);
  }

  async changeStatusByAdmin(admin: AuthUser, orderId: string, newStatus: OrderStatus, note: string | null): Promise<AdminOrderDto> {
    await this.transaction((tx) => this.applyTransition(tx, orderId, newStatus, { actorId: admin.id, note }));

    const order = await this.orders.findAdminById(orderId);
    if (!order) throw AppError.notFound("Order not found.", "ORDER_NOT_FOUND");

    this.notifications.orderStatusChanged(order.user.email, order.orderNumber, order.orderStatus);
    return toAdminOrderDto(order);
  }

  // ─────────────────────── Status transitions (core) ───────────────────────

  /**
   * Order ka status badalta hai aur us badlaav ke saare side-effects (stock, payment) lagata hai.
   * Hamesha kisi transaction ke andar chalta hai. PaymentService bhi isi ko use karta hai.
   */
  async applyTransition(tx: Db, orderId: string, newStatus: OrderStatus, options: TransitionOptions = {}): Promise<void> {
    const order = await this.lockAndLoad(orderId, tx);
    const oldStatus = order.orderStatus;

    if (!canTransition(oldStatus, newStatus)) {
      throw AppError.conflict(
        `An order that is ${this.label(oldStatus)} cannot be changed to ${this.label(newStatus)}.`,
        "INVALID_STATUS_TRANSITION",
      );
    }

    const actorId = options.actorId ?? null;
    const reference = { referenceType: "ORDER", referenceId: order.id, createdBy: actorId };

    if (newStatus === "CONFIRMED") {
      // Online order bina verified payment ke confirm nahi ho sakta.
      if (order.paymentMethod === "ONLINE" && !order.payments.some((payment) => payment.status === "SUCCESS")) {
        throw AppError.conflict("This online order is still waiting for payment.", "PAYMENT_NOT_VERIFIED");
      }
      for (const item of order.items) {
        const committed = await this.inventory.commitSale(item.bookId, item.quantity, tx);
        if (!committed) throw new Error(`Inventory out of sync for book ${item.bookId} on order ${order.orderNumber}`);
        await this.inventory.addMovement(
          { bookId: item.bookId, movementType: "SALE", quantityChange: -item.quantity, note: `Order ${order.orderNumber}`, ...reference },
          tx,
        );
      }
    }

    if (newStatus === "CANCELLED") {
      for (const item of order.items) {
        if (oldStatus === "PENDING") {
          // Abhi sirf reserve hua tha — reservation chhod do.
          const released = await this.inventory.releaseReservation(item.bookId, item.quantity, tx);
          if (!released) throw new Error(`Inventory out of sync for book ${item.bookId} on order ${order.orderNumber}`);
          await this.inventory.addMovement(
            {
              bookId: item.bookId,
              movementType: "RESERVATION_RELEASE",
              quantityChange: item.quantity,
              note: `Order ${order.orderNumber} cancelled before confirmation`,
              ...reference,
            },
            tx,
          );
        } else {
          // Bik chuka tha par dispatch nahi hua — copies wapas shelf par.
          await this.inventory.adjustOnHand(item.bookId, item.quantity, tx);
          await this.inventory.addMovement(
            {
              bookId: item.bookId,
              movementType: "RETURN",
              quantityChange: item.quantity,
              note: `Order ${order.orderNumber} cancelled before dispatch`,
              ...reference,
            },
            tx,
          );
        }
      }
      // Jo payment abhi tak aaya hi nahi, use band kar do. (Aaya hua payment SUCCESS hi rehta hai — uska refund alag step hai.)
      await this.payments.updateStatusForOrder(order.id, ["INITIATED", "PENDING"], "FAILED", { gatewayResponseRef: "order_cancelled" }, tx);
    }

    if (newStatus === "DELIVERED" && order.paymentMethod === "COD") {
      // COD: paisa delivery par milta hai, isliye payment yahin "paid" hota hai.
      await this.payments.updateStatusForOrder(
        order.id,
        ["PENDING"],
        "SUCCESS",
        { paidAt: new Date(), gatewayResponseRef: "cod_collected_on_delivery" },
        tx,
      );
    }

    if (newStatus === "REFUNDED") {
      await this.payments.updateStatusForOrder(order.id, ["SUCCESS"], "REFUNDED", { gatewayResponseRef: "refund_recorded_by_admin" }, tx);
    }

    await this.orders.updateStatus(order.id, { oldStatus, newStatus, note: options.note ?? null, changedBy: actorId }, tx);
  }

  /**
   * Online orders jinka payment time par nahi aaya: cancel karo aur stock free karo.
   * server.ts ise har kuch minute mein chalata hai.
   */
  async expireStaleOnlineOrders(): Promise<number> {
    const cutoff = new Date(Date.now() - env.reservationTimeoutMinutes * 60_000);
    const stale = await this.orders.findStalePendingOnlineOrders(cutoff);
    let expired = 0;

    for (const { id } of stale) {
      try {
        await this.transaction(async (tx) => {
          const order = await this.lockAndLoad(id, tx);
          // Lock milne tak payment aa chuka ho sakta hai — dobara check karo.
          if (order.orderStatus !== "PENDING" || order.payments.some((payment) => payment.status === "SUCCESS")) return;
          await this.applyTransition(tx, id, "CANCELLED", { note: "Payment was not completed in time" });
          expired += 1;
        });
      } catch (error) {
        console.error(`[orders] could not expire order ${id}`, error);
      }
    }
    return expired;
  }

  // ───────────────────────────── Helpers ─────────────────────────────

  private async lockAndLoad(orderId: string, tx: Db): Promise<OrderRecord> {
    await this.orders.lockById(orderId, tx);
    return this.requireOrder(orderId, tx);
  }

  private async requireOrder(orderId: string, db: Db): Promise<OrderRecord> {
    const order = await this.orders.findById(orderId, db);
    if (!order) throw AppError.notFound("Order not found.", "ORDER_NOT_FOUND");
    return order;
  }

  private label(status: OrderStatus): string {
    return status.replace(/_/g, " ").toLowerCase();
  }
}
