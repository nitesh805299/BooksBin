/**
 * NotificationService — customer ko bheje jaane wale messages (order placed, status update...).
 *
 * ⚠ Abhi koi email provider chuna nahi gaya hai (project documents mein yeh open decision hai).
 * Isliye yeh service messages ko sirf server ke console mein log karti hai aur ek chhoti
 * "outbox" list mein rakhti hai. Jab email provider final ho, to sirf `deliver()` method
 * badalna hoga — baaki application ko kuch pata nahi chalega.
 *
 * Rule: notification fail hone se order ya payment kabhi kharab nahi hona chahiye,
 * isliye yeh service kabhi error throw nahi karti.
 */
import { env } from "../config/env";

export interface OutboxMessage {
  to: string;
  subject: string;
  body: string;
  sentAt: Date;
}

export class NotificationService {
  /** Aakhri kuch messages (development aur tests mein dekhne ke liye). */
  readonly outbox: OutboxMessage[] = [];

  private deliver(to: string, subject: string, body: string): void {
    try {
      this.outbox.push({ to, subject, body, sentAt: new Date() });
      if (this.outbox.length > 50) this.outbox.shift();
      if (!env.isTest) {
        console.log(`[notification] to=${to} subject="${subject}"\n${body}\n`);
      }
    } catch {
      // Jaan-boojh kar khaali: notification ki galti business flow ko nahi rokegi.
    }
  }

  passwordReset(to: string, resetLink: string): void {
    this.deliver(
      to,
      "Reset your BooksBin password",
      `Use this link within 30 minutes to choose a new password:\n${resetLink}\nIf you did not ask for this, you can ignore this message.`,
    );
  }

  orderPlaced(to: string, orderNumber: string, totalAmount: string): void {
    this.deliver(to, `Order ${orderNumber} received`, `Thank you. We have received your order ${orderNumber} for ₹${totalAmount}.`);
  }

  orderStatusChanged(to: string, orderNumber: string, newStatus: string): void {
    this.deliver(to, `Order ${orderNumber} update`, `Your order ${orderNumber} is now: ${newStatus.replace(/_/g, " ").toLowerCase()}.`);
  }

  paymentResult(to: string, orderNumber: string, succeeded: boolean): void {
    this.deliver(
      to,
      succeeded ? `Payment received for ${orderNumber}` : `Payment failed for ${orderNumber}`,
      succeeded
        ? `We have received your payment for order ${orderNumber}.`
        : `Your payment for order ${orderNumber} did not go through. You can try again from your orders page.`,
    );
  }
}
