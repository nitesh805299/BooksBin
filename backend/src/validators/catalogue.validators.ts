import { z } from "zod";
import { moneySchema, nullableText, optionalText, paginationSchema } from "./common.validators";

const booleanQuery = z
  .enum(["true", "false", "1", "0"])
  .optional()
  .transform((value) => (value === undefined ? undefined : value === "true" || value === "1"));

/** GET /api/books?search=...&category=...&minPrice=...&sort=...&page=... */
export const listBooksQuerySchema = paginationSchema
  .extend({
    search: optionalText(100),
    category: optionalText(140),
    minPrice: z.coerce.number().nonnegative().optional(),
    maxPrice: z.coerce.number().nonnegative().optional(),
    inStock: booleanQuery,
    sort: z.enum(["newest", "price_asc", "price_desc", "title", "popularity"]).default("newest"),
  })
  .refine((query) => query.minPrice === undefined || query.maxPrice === undefined || query.minPrice <= query.maxPrice, {
    message: "Minimum price cannot be more than maximum price.",
    path: ["minPrice"],
  });
export type ListBooksQuery = z.infer<typeof listBooksQuerySchema>;

export const adminListBooksQuerySchema = paginationSchema.extend({
  search: optionalText(100),
  categoryId: z.uuid().optional(),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional(),
  sort: z.enum(["newest", "price_asc", "price_desc", "title", "popularity"]).default("newest"),
});
export type AdminListBooksQuery = z.infer<typeof adminListBooksQuerySchema>;

const isbn10 = z.string().trim().regex(/^\d{9}[\dXx]$/, "ISBN-10 must be 10 characters.");
const isbn13 = z.string().trim().regex(/^\d{13}$/, "ISBN-13 must be 13 digits.");
const emptyToNull = <T extends z.ZodType>(schema: T) =>
  schema.or(z.literal("")).nullish().transform((value) => (value ? value : null));

const bookFields = {
  categoryId: z.uuid("Choose a category."),
  title: z.string().trim().min(1, "Enter the title.").max(255),
  subtitle: nullableText(255),
  authorName: z.string().trim().min(1, "Enter the author.").max(255),
  publisher: nullableText(180),
  isbn10: emptyToNull(isbn10),
  isbn13: emptyToNull(isbn13),
  language: nullableText(50),
  description: nullableText(10_000),
  coverImageUrl: emptyToNull(z.url("Enter a valid image URL.").max(2_000)),
  mrp: moneySchema,
  sellingPrice: moneySchema,
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).default("DRAFT"),
};

const priceRule = (book: { mrp?: number | undefined; sellingPrice?: number | undefined }) =>
  book.mrp === undefined || book.sellingPrice === undefined || book.sellingPrice <= book.mrp;
const priceRuleMessage = { message: "Selling price cannot be more than MRP.", path: ["sellingPrice"] };

export const createBookSchema = z
  .object({
    ...bookFields,
    initialStock: z.coerce.number().int().min(0).max(100_000).default(0),
    reorderLevel: z.coerce.number().int().min(0).max(100_000).default(2),
  })
  .refine(priceRule, priceRuleMessage);
export type CreateBookInput = z.infer<typeof createBookSchema>;

/**
 * Update mein poora form aata hai (sirf badle hue fields nahi). Isse "field bheja hi nahi" aur
 * "field ko khaali karo" ka confusion nahi hota.
 */
export const updateBookSchema = z
  .object({
    ...bookFields,
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]),
    reorderLevel: z.coerce.number().int().min(0).max(100_000),
  })
  .refine(priceRule, priceRuleMessage);
export type UpdateBookInput = z.infer<typeof updateBookSchema>;

/** Sirf publish / unpublish / archive ke liye. */
export const bookStatusSchema = z.object({ status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]) });

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Enter the category name.").max(120),
  description: nullableText(2_000),
  displayOrder: z.coerce.number().int().min(0).max(10_000).default(0),
  isActive: z.boolean().default(true),
});
export type CategoryInput = z.infer<typeof categorySchema>;

export const updateCategorySchema = categorySchema;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

/** Admin stock adjustment. */
export const adjustInventorySchema = z
  .object({
    movementType: z.enum(["RECEIPT", "RETURN", "ADJUSTMENT"]),
    quantityChange: z.coerce.number().int().min(-100_000).max(100_000),
    note: nullableText(500),
  })
  .refine((input) => input.quantityChange !== 0, { message: "Quantity change cannot be zero.", path: ["quantityChange"] })
  .refine((input) => input.movementType === "ADJUSTMENT" || input.quantityChange > 0, {
    message: "Receipts and returns must add stock. Use an adjustment to remove stock.",
    path: ["quantityChange"],
  })
  .refine((input) => input.movementType !== "ADJUSTMENT" || (input.note !== null && input.note.length >= 3), {
    message: "Give a reason for the adjustment.",
    path: ["note"],
  });
export type AdjustInventoryInput = z.infer<typeof adjustInventorySchema>;

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "Choose a rating from 1 to 5.").max(5),
  reviewText: nullableText(2_000),
});
export type ReviewInput = z.infer<typeof reviewSchema>;

export const moderateReviewSchema = z.object({ status: z.enum(["PENDING", "APPROVED", "REJECTED"]) });

export const adminReviewsQuerySchema = paginationSchema.extend({
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
});
