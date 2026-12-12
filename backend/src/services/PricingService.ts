/**
 * PricingService — order ka total nikalna: subtotal, coupon discount, shipping.
 *
 * Sabse zaroori rule: total HAMESHA server par, database ke prices se calculate hota hai.
 * Browser se aaya koi price ya total kabhi use nahi hota — warna koi bhi request
 * badal kar ₹500 ki book ₹1 mein khareed leta.
 */
import { env } from "../config/env";
import type { Db } from "../config/prisma";
import type { Coupon } from "../generated/prisma/client";
import type { CouponRepository } from "../repositories/CouponRepository";
import { type Money, ZERO, formatMoney, money, roundMoney } from "../utils/money";

export interface PricedLine {
  unitPrice: Money;
  quantity: number;
}

export interface OrderPricing {
  subtotal: Money;
  discountAmount: Money;
  shippingAmount: Money;
  taxAmount: Money;
  totalAmount: Money;
  coupon: Coupon | null;
  /** Coupon diya gaya tha par laga nahi — wajah (customer ko dikhane ke liye). */
  couponError: string | null;
}

export class PricingService {
  constructor(private readonly coupons: CouponRepository) {}

  /**
   * @param db  Checkout transaction ka client. Diya ho to coupon row lock hoti hai,
   *            taaki usage limit do checkouts ke beech na toote.
   */
  async calculate(lines: PricedLine[], couponCode: string | null, db?: Db): Promise<OrderPricing> {
    const subtotal = lines.reduce((sum, line) => sum.plus(line.unitPrice.times(line.quantity)), ZERO);

    let coupon: Coupon | null = null;
    let couponError: string | null = null;
    let discountAmount = ZERO;

    if (couponCode) {
      const found = await this.coupons.findByCode(couponCode, db);
      if (found && db) await this.coupons.lockById(found.id, db);
      couponError = await this.checkCoupon(found, subtotal, db);
      if (found && couponError === null) {
        coupon = found;
        discountAmount = this.discountFor(found, subtotal);
      }
    }

    const afterDiscount = subtotal.minus(discountAmount);
    const shippingAmount = this.shippingFor(afterDiscount);
    // Tax: abhi 0. Tax/invoice rules project documents mein open decision hain; prices tax-inclusive maane gaye hain.
    const taxAmount = ZERO;
    const totalAmount = roundMoney(afterDiscount.plus(shippingAmount).plus(taxAmount));

    return { subtotal: roundMoney(subtotal), discountAmount, shippingAmount, taxAmount, totalAmount, coupon, couponError };
  }

  /** null = coupon theek hai. Warna customer ko dikhane wala message. */
  private async checkCoupon(coupon: Coupon | null, subtotal: Money, db?: Db): Promise<string | null> {
    if (!coupon || !coupon.isActive) return "This coupon code is not valid.";

    const now = new Date();
    if (now < coupon.startsAt) return "This coupon is not active yet.";
    if (now > coupon.expiresAt) return "This coupon has expired.";

    if (subtotal.lt(coupon.minimumOrderAmount)) {
      return `Add items worth ₹${formatMoney(coupon.minimumOrderAmount)} or more to use this coupon.`;
    }

    if (coupon.usageLimit !== null) {
      const used = await this.coupons.countUsage(coupon.id, db);
      if (used >= coupon.usageLimit) return "This coupon has reached its usage limit.";
    }

    return null;
  }

  private discountFor(coupon: Coupon, subtotal: Money): Money {
    let discount =
      coupon.discountType === "PERCENTAGE"
        ? subtotal.times(coupon.discountValue).div(100)
        : money(coupon.discountValue);

    if (coupon.maxDiscountAmount !== null && discount.gt(coupon.maxDiscountAmount)) {
      discount = money(coupon.maxDiscountAmount);
    }
    // Discount kabhi subtotal se zyada nahi ho sakta (total negative nahi hoga).
    if (discount.gt(subtotal)) discount = subtotal;

    return roundMoney(discount);
  }

  /** Flat delivery fee; ek amount ke upar free. (Values .env se — business owner ko confirm karni hain.) */
  private shippingFor(orderValue: Money): Money {
    if (orderValue.lte(0)) return ZERO;
    return orderValue.gte(env.freeShippingThreshold) ? ZERO : money(env.shippingFlatFee);
  }

  describeShipping() {
    return {
      flatFee: formatMoney(env.shippingFlatFee),
      freeAbove: formatMoney(env.freeShippingThreshold),
    };
  }
}
