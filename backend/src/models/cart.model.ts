/**
 * Cart aur wishlist ke API shapes.
 */
import type { CartItemRecord, CartRecord } from "../repositories/CartRepository";
import type { WishlistRecord } from "../repositories/WishlistRepository";
import { ZERO, formatMoney, money } from "../utils/money";
import { type BookSummaryDto, stockInfo, toBookSummary } from "./book.model";

/** Kya is cart line ko abhi order kiya ja sakta hai? */
export type CartItemIssue = "UNAVAILABLE" | "OUT_OF_STOCK" | "INSUFFICIENT_STOCK" | null;

export function cartItemIssue(item: CartItemRecord): CartItemIssue {
  if (item.book.status !== "ACTIVE") return "UNAVAILABLE";
  const { availableStock } = stockInfo(item.book.inventory);
  if (availableStock <= 0) return "OUT_OF_STOCK";
  if (item.quantity > availableStock) return "INSUFFICIENT_STOCK";
  return null;
}

export interface CartItemDto {
  id: string;
  quantity: number;
  lineTotal: string;
  issue: CartItemIssue;
  book: BookSummaryDto;
}

export interface CartDto {
  id: string;
  items: CartItemDto[];
  itemCount: number;
  subtotal: string;
  hasIssues: boolean;
}

export function toCartDto(cart: CartRecord): CartDto {
  let subtotal = ZERO;
  let itemCount = 0;

  const items = cart.items.map((item): CartItemDto => {
    // Price hamesha database ke current selling price se — browser se aayi value se nahi.
    const lineTotal = money(item.book.sellingPrice).times(item.quantity);
    const issue = cartItemIssue(item);
    if (issue !== "UNAVAILABLE") {
      subtotal = subtotal.plus(lineTotal);
      itemCount += item.quantity;
    }
    return {
      id: item.id,
      quantity: item.quantity,
      lineTotal: formatMoney(lineTotal),
      issue,
      book: toBookSummary(item.book),
    };
  });

  return {
    id: cart.id,
    items,
    itemCount,
    subtotal: formatMoney(subtotal),
    hasIssues: items.some((item) => item.issue !== null),
  };
}

export interface WishlistDto {
  id: string;
  items: { id: string; addedAt: string; book: BookSummaryDto }[];
}

export function toWishlistDto(wishlist: WishlistRecord): WishlistDto {
  return {
    id: wishlist.id,
    items: wishlist.items
      .filter((item) => item.book.status === "ACTIVE")
      .map((item) => ({
        id: item.id,
        addedAt: item.createdAt.toISOString(),
        book: toBookSummary(item.book),
      })),
  };
}
