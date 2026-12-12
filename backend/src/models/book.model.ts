/**
 * Book model (API shape) aur stock ka hisaab.
 */
import type { Category, Inventory } from "../generated/prisma/client";
import type { BookRecord } from "../repositories/BookRepository";
import type { RatingSummary } from "../repositories/ReviewRepository";
import { discountPercent, formatMoney } from "../utils/money";

export interface StockInfo {
  availableStock: number;
  inStock: boolean;
  lowStock: boolean;
}

/**
 * Available Stock = Quantity on Hand − Quantity Reserved
 * (Reserved = woh copies jo kisi ke order ke liye rakh li gayi hain.)
 */
export function stockInfo(inventory: Inventory | null): StockInfo {
  if (!inventory) return { availableStock: 0, inStock: false, lowStock: false };
  const availableStock = Math.max(0, inventory.quantityOnHand - inventory.quantityReserved);
  return {
    availableStock,
    inStock: availableStock > 0,
    lowStock: availableStock > 0 && availableStock <= inventory.reorderLevel,
  };
}

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
  bookCount?: number;
}

export function toCategoryDto(category: Category, bookCount?: number): CategoryDto {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    displayOrder: category.displayOrder,
    isActive: category.isActive,
    ...(bookCount !== undefined ? { bookCount } : {}),
  };
}

export interface BookSummaryDto extends StockInfo {
  id: string;
  title: string;
  subtitle: string | null;
  authorName: string;
  coverImageUrl: string | null;
  mrp: string;
  sellingPrice: string;
  discountPercent: number;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  category: { id: string; name: string; slug: string };
  rating: RatingSummary;
}

export interface BookDetailDto extends BookSummaryDto {
  publisher: string | null;
  isbn10: string | null;
  isbn13: string | null;
  language: string | null;
  description: string | null;
  relatedBooks: BookSummaryDto[];
}

const NO_RATING: RatingSummary = { average: null, count: 0 };

export function toBookSummary(book: BookRecord, rating: RatingSummary = NO_RATING): BookSummaryDto {
  return {
    id: book.id,
    title: book.title,
    subtitle: book.subtitle,
    authorName: book.authorName,
    coverImageUrl: book.coverImageUrl,
    mrp: formatMoney(book.mrp),
    sellingPrice: formatMoney(book.sellingPrice),
    discountPercent: discountPercent(book.mrp, book.sellingPrice),
    status: book.status,
    category: { id: book.category.id, name: book.category.name, slug: book.category.slug },
    rating,
    ...stockInfo(book.inventory),
  };
}

export function toBookDetail(book: BookRecord, rating: RatingSummary, relatedBooks: BookSummaryDto[]): BookDetailDto {
  return {
    ...toBookSummary(book, rating),
    publisher: book.publisher,
    isbn10: book.isbn10,
    isbn13: book.isbn13,
    language: book.language,
    description: book.description,
    relatedBooks,
  };
}

/** Admin ko stock ke andar ke numbers bhi dikhte hain. */
export interface AdminBookDto extends BookDetailDto {
  quantityOnHand: number;
  quantityReserved: number;
  reorderLevel: number;
  createdAt: string;
  updatedAt: string;
}

export function toAdminBook(book: BookRecord): AdminBookDto {
  return {
    ...toBookDetail(book, NO_RATING, []),
    quantityOnHand: book.inventory?.quantityOnHand ?? 0,
    quantityReserved: book.inventory?.quantityReserved ?? 0,
    reorderLevel: book.inventory?.reorderLevel ?? 0,
    createdAt: book.createdAt.toISOString(),
    updatedAt: book.updatedAt.toISOString(),
  };
}
