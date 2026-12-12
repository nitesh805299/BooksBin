import { z } from "zod";
import { moneySchema, nullableText, optionalText, paginationSchema } from "./common.validators";

/** Ek order mein ek book ki zyada se zyada itni copies. */
export const MAX_QUANTITY_PER_ITEM = 10;

const quantitySchema = z.coerce
  .number()
  .int("Quantity must be a whole number.")
  .min(1, "Quantity must be at least 1.")
  .max(MAX_QUANTITY_PER_ITEM, `You can order at most ${MAX_QUANTITY_PER_ITEM} copies of one book.`);

export const addCartItemSchema = z.object({
  bookId: z.uuid("Invalid book ID."),
  quantity: quantitySchema.default(1),
});

export const updateCartItemSchema = z.object({ quantity: quantitySchema });

export const cartItemParamSchema = z.object({ itemId: z.uuid("Invalid cart item ID.") });

export const wishlistItemSchema = z.object({ bookId: z.uuid("Invalid book ID.") });

/** Coupon code hamesha UPPERCASE mein compare hota hai. */
const couponCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{3,40}$/, "Coupon codes use 3-40 letters, numbers, - or _.");

const optionalCouponCode = couponCodeSchema.or(z.literal("")).nullish().transform((value) => (value ? value : null));

/** Dhyan do: yahan koi price ya total nahi hai. Server sab kuch khud calculate karta hai. */
export const orderPreviewSchema = z.object({
  couponCode: optionalCouponCode,
});

export const placeOrderSchema = z.object({
  addressId: z.uuid("Choose a delivery address."),
  paymentMethod: z.enum(["ONLINE", "COD"]),
  couponCode: optionalCouponCode,
});
export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;

export const createPaymentSchema = z.object({ orderId: z.uuid() });

export const simulatePaymentSchema = z.object({
  orderId: z.uuid(),
  outcome: z.enum(["success", "failure"]),
});

const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
  "RETURNED",
  "REFUNDED",
] as const;

export const adminOrdersQuerySchema = paginationSchema.extend({
  status: z.enum(ORDER_STATUSES).optional(),
  search: optionalText(100),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: nullableText(500),
});

export const adminCustomersQuerySchema = paginationSchema.extend({ search: optionalText(100) });

const couponFields = {
  code: couponCodeSchema,
  discountType: z.enum(["PERCENTAGE", "FIXED"]),
  discountValue: moneySchema.refine((value) => value > 0, "Discount must be more than 0."),
  minimumOrderAmount: moneySchema.default(0),
  maxDiscountAmount: moneySchema.nullish().transform((value) => value ?? null),
  startsAt: z.coerce.date(),
  expiresAt: z.coerce.date(),
  usageLimit: z.coerce.number().int().min(1).nullish().transform((value) => value ?? null),
  isActive: z.boolean().default(true),
};

type CouponShape = {
  discountType?: "PERCENTAGE" | "FIXED" | undefined;
  discountValue?: number | undefined;
  startsAt?: Date | undefined;
  expiresAt?: Date | undefined;
};
const percentRule = (c: CouponShape) => c.discountType !== "PERCENTAGE" || c.discountValue === undefined || c.discountValue <= 100;
const dateRule = (c: CouponShape) => !c.startsAt || !c.expiresAt || c.startsAt < c.expiresAt;

export const createCouponSchema = z
  .object(couponFields)
  .refine(percentRule, { message: "Percentage discount cannot be more than 100.", path: ["discountValue"] })
  .refine(dateRule, { message: "Expiry must be after the start date.", path: ["expiresAt"] });
export type CreateCouponInput = z.infer<typeof createCouponSchema>;

export const updateCouponSchema = z
  .object(couponFields)
  .omit({ code: true })
  .refine(percentRule, { message: "Percentage discount cannot be more than 100.", path: ["discountValue"] })
  .refine(dateRule, { message: "Expiry must be after the start date.", path: ["expiresAt"] });
export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;
