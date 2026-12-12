/**
 * Kai modules mein dobara use hone wale Zod schemas.
 *
 * Zod schema = "is data ka shape aisa hona chahiye" ki definition.
 * `schema.parse(data)` ya to saaf, typed data lautata hai, ya ZodError phenkta hai
 * jise errorHandler 400 response mein badal deta hai.
 */
import { z } from "zod";

/** URL ke `:id` jaise params — valid UUID hona chahiye. */
export const idParamSchema = z.object({ id: z.uuid("Invalid ID.") });

export const bookIdParamSchema = z.object({ bookId: z.uuid("Invalid book ID.") });

/** Query string hamesha text hoti hai ("2"), isliye `coerce` use number banata hai. */
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(24),
});

/** "", "  " ko undefined maan lo — khaali search box ka matlab "koi filter nahi". */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value === "" ? undefined : value));

/** Optional field jo null bhi ho sakta hai; khaali string ko null bana deta hai. */
export const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value === "" || value === undefined ? null : value));

/** Indian mobile number: 10 digits, 6-9 se shuru, +91 optional. */
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^(?:\+91[\s-]?)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number.");

/** Paise ki value: 0 ya zyada, max 2 decimal places. */
export const moneySchema = z.coerce
  .number()
  .nonnegative("Amount cannot be negative.")
  .max(9_999_999, "Amount is too large.")
  .refine((value) => Math.round(value * 100) === Number((value * 100).toFixed(6)), "Use at most 2 decimal places.");
