/**
 * PaymentService — online payment ka flow.
 *
 * ⚠ Asli payment gateway abhi chuna nahi gaya (project documents mein open decision).
 * Isliye yahan ek "demo" provider hai jo asli gateway jaisa hi behave karta hai, par
 * koi asli paisa nahi lagta. Isse poora flow seekha aur test kiya ja sakta hai.
 * Asli gateway (jaise Razorpay) jodte waqt yahi do cheezein badlengi:
 * payment session banana, aur webhook ka signature format.
 *
 * ── Asli gateway kaise kaam karta hai ──
 *   1. Hum gateway ko bolte hain "is order ke liye ₹X ka payment shuru karo".
 *   2. Customer gateway ke page par pay karta hai. (Card details hamare server tak aate hi nahi.)
 *   3. Gateway hamare server ko seedha ek message bhejta hai — ise WEBHOOK kehte hain:
 *      "payment successful". Us message par ek SIGNATURE hota hai.
 *   4. Hum signature check karte hain. Sahi ho tabhi order ko paid maante hain.
 *
 * Browser ka "payment success" page akela kabhi proof nahi hai — koi bhi us URL ko khud khol sakta hai.
 * Sirf signed webhook par bharosa hota hai.
 */
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { env } from "../config/env";
import type { TransactionRunner } from "../config/prisma";
import type { OrderRepository } from "../repositories/OrderRepository";
import type { PaymentRepository } from "../repositories/PaymentRepository";
import type { UserRepository } from "../repositories/UserRepository";
import { AppError } from "../utils/AppError";
import { generateProviderPaymentId } from "../utils/identifiers";
import { formatMoney, money } from "../utils/money";
import type { NotificationService } from "./NotificationService";
import type { OrderService } from "./OrderService";

const webhookEventSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["payment.succeeded", "payment.failed"]),
  data: z.object({
    providerPaymentId: z.string().min(1),
    amount: z.string().regex(/^\d+\.\d{2}$/),
  }),
});
type WebhookEvent = z.infer<typeof webhookEventSchema>;

export interface PaymentSessionDto {
  paymentId: string;
  orderId: string;
  orderNumber: string;
  provider: string;
  amount: string;
  /** Asli gateway mein yeh gateway ke hosted page ka URL hota. Demo mein hamara apna demo page. */
  checkoutPath: string;
}

export interface WebhookResult {
  /** true = yeh event pehle hi process ho chuka tha; kuch nahi badla. */
  duplicate: boolean;
}

export class PaymentService {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly orders: OrderRepository,
    private readonly users: UserRepository,
    private readonly orderService: OrderService,
    private readonly notifications: NotificationService,
    private readonly transaction: TransactionRunner,
  ) {}

  getConfig() {
    return {
      cod: true,
      online: env.paymentProvider !== "none",
      provider: env.paymentProvider,
      isDemo: env.paymentProvider === "demo",
    };
  }

  /** Online order ke liye payment shuru karo (ya fail hone ke baad dobara try). */
  async createPayment(userId: string, orderId: string): Promise<PaymentSessionDto> {
    this.assertOnlineEnabled();

    const order = await this.orders.findForUser(orderId, userId);
    if (!order) throw AppError.notFound("Order not found.", "ORDER_NOT_FOUND");
    if (order.paymentMethod !== "ONLINE") {
      throw AppError.badRequest("This order is not an online-payment order.", "NOT_ONLINE_ORDER");
    }
    if (order.orderStatus !== "PENDING") {
      throw AppError.conflict("This order is no longer waiting for payment.", "ORDER_NOT_PAYABLE");
    }

    let payment = await this.payments.findLatestForOrder(order.id);
    if (payment?.status === "SUCCESS") {
      throw AppError.conflict("This order has already been paid.", "ALREADY_PAID");
    }
    // Pichhla attempt fail ho gaya tha — naya attempt, naya record. Purana record history mein rehta hai.
    if (!payment || payment.status !== "INITIATED") {
      payment = await this.payments.create({
        orderId: order.id,
        provider: env.paymentProvider,
        providerPaymentId: generateProviderPaymentId(env.paymentProvider),
        paymentMethod: "ONLINE",
        amount: order.totalAmount,
        status: "INITIATED",
      });
    }

    return {
      paymentId: payment.id,
      orderId: order.id,
      orderNumber: order.orderNumber,
      provider: env.paymentProvider,
      amount: formatMoney(payment.amount),
      checkoutPath: `/checkout/pay/${order.id}`,
    };
  }

  /**
   * Gateway se aaya webhook process karta hai.
   *
   * @param rawBody  Request ki body BILKUL waisi jaisi aayi thi (bytes). Signature inhi bytes par bana hai,
   *                 isliye JSON parse karne se pehle check karna zaroori hai.
   */
  async handleWebhook(rawBody: Buffer, signature: string | undefined): Promise<WebhookResult> {
    this.assertOnlineEnabled();

    // 1. Signature check. Galat signature = message gateway ne nahi bheja. Turant reject.
    if (!signature || !this.isValidSignature(rawBody, signature)) {
      throw AppError.unauthorized("Invalid webhook signature.", "INVALID_SIGNATURE");
    }

    // 2. Ab body par bharosa kar sakte hain — parse aur validate karo.
    let event: WebhookEvent;
    try {
      event = webhookEventSchema.parse(JSON.parse(rawBody.toString("utf8")));
    } catch {
      throw AppError.badRequest("Malformed webhook payload.", "INVALID_WEBHOOK_PAYLOAD");
    }

    const known = await this.payments.findByProviderPaymentId(event.data.providerPaymentId);
    if (!known) throw AppError.notFound("Unknown payment reference.", "PAYMENT_NOT_FOUND");

    const outcome = await this.transaction(async (tx) => {
      // Order lock karo, phir payment ko lock ke ANDAR dobara padho — taaki do webhooks ek saath na chalein.
      await this.orders.lockById(known.orderId, tx);
      const payment = await this.payments.findByProviderPaymentId(event.data.providerPaymentId, tx);
      const order = await this.orders.findById(known.orderId, tx);
      if (!payment || !order) throw AppError.notFound("Unknown payment reference.", "PAYMENT_NOT_FOUND");

      // 3. IDEMPOTENCY: gateways ek hi webhook kai baar bhej sakte hain (retry).
      //    Agar yeh payment pehle hi final ho chuka hai, to dobara kuch mat karo.
      if (payment.status !== "INITIATED" && payment.status !== "PENDING") {
        return { duplicate: true, order, succeeded: false };
      }

      if (event.type === "payment.failed") {
        await this.payments.update(payment.id, { status: "FAILED", gatewayResponseRef: event.id }, tx);
        return { duplicate: false, order, succeeded: false };
      }

      // 4. Amount match hona chahiye — gateway ne utna hi paisa liya jitna order ka total tha.
      if (!money(event.data.amount).equals(payment.amount)) {
        throw AppError.badRequest("Payment amount does not match the order.", "AMOUNT_MISMATCH");
      }

      await this.payments.update(payment.id, { status: "SUCCESS", paidAt: new Date(), gatewayResponseRef: event.id }, tx);

      // 5. Payment verify ho gaya -> order confirm (isse stock bhi "sold" ho jata hai).
      //    Agar order is beech cancel/expire ho chuka hai to payment SUCCESS hi rehta hai;
      //    Admin use dashboard se REFUNDED kar sakta hai.
      if (order.orderStatus === "PENDING") {
        await this.orderService.applyTransition(tx, order.id, "CONFIRMED", { note: "Payment received" });
      }
      return { duplicate: false, order, succeeded: true };
    });

    if (!outcome.duplicate) {
      const customer = await this.users.findById(outcome.order.userId);
      if (customer) this.notifications.paymentResult(customer.email, outcome.order.orderNumber, outcome.succeeded);
    }

    return { duplicate: outcome.duplicate };
  }

  /**
   * DEMO ONLY: gateway ka kaam hum khud karte hain — ek signed webhook banakar usi
   * handleWebhook() ko dete hain jise asli gateway call karta. Isliye signature check,
   * idempotency aur amount check — sab asli raste se hi guzarte hain.
   */
  async simulateGatewayCallback(userId: string, orderId: string, outcome: "success" | "failure"): Promise<WebhookResult> {
    if (env.paymentProvider !== "demo") {
      throw AppError.notFound("Not available.", "ROUTE_NOT_FOUND");
    }

    const order = await this.orders.findForUser(orderId, userId);
    if (!order) throw AppError.notFound("Order not found.", "ORDER_NOT_FOUND");

    const payment = await this.payments.findLatestForOrder(order.id);
    if (!payment || !payment.providerPaymentId || payment.status !== "INITIATED") {
      throw AppError.conflict("There is no payment waiting for this order.", "NO_PENDING_PAYMENT");
    }

    const rawBody = this.buildDemoEvent(payment.providerPaymentId, formatMoney(payment.amount), outcome);
    return this.handleWebhook(rawBody, this.sign(rawBody));
  }

  buildDemoEvent(providerPaymentId: string, amount: string, outcome: "success" | "failure"): Buffer {
    const event: WebhookEvent = {
      id: `evt_${randomUUID()}`,
      type: outcome === "success" ? "payment.succeeded" : "payment.failed",
      data: { providerPaymentId, amount },
    };
    return Buffer.from(JSON.stringify(event), "utf8");
  }

  /** HMAC-SHA256: body + secret se bana signature. Secret ke bina sahi signature koi nahi bana sakta. */
  sign(rawBody: Buffer): string {
    return createHmac("sha256", env.paymentWebhookSecret).update(rawBody).digest("hex");
  }

  private isValidSignature(rawBody: Buffer, signature: string): boolean {
    const expected = Buffer.from(this.sign(rawBody), "utf8");
    const received = Buffer.from(signature, "utf8");
    // timingSafeEqual: comparison ka time hamesha ek jaisa — attacker time naap kar signature guess nahi kar sakta.
    return expected.length === received.length && timingSafeEqual(expected, received);
  }

  private assertOnlineEnabled(): void {
    if (env.paymentProvider === "none") {
      throw AppError.badRequest("Online payment is not available right now.", "PAYMENT_METHOD_UNAVAILABLE");
    }
  }
}
