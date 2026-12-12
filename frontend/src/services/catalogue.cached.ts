/**
 * Cached catalogue reads — jo data har request par badalta nahi (categories, home page ki shelves).
 *
 * "use cache" ka matlab: Next.js result ko kuch minute yaad rakhta hai, isliye har visitor ke
 * liye backend ko dobara call nahi karna padta. Stock/price ki asli jaanch to cart aur checkout
 * mein backend hamesha khud karta hai, isliye thoda purana number dikhna safe hai.
 */
import "server-only";
import { cacheLife } from "next/cache";
import type { BookSummary, Category } from "@/types/api";
import { getBooks, getCategories } from "./catalogue.server";

export async function getCachedCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("minutes");
  try {
    return await getCategories();
  } catch {
    return [];
  }
}

export async function getCachedShelf(sort: "popularity" | "newest", limit: number, category?: string): Promise<BookSummary[]> {
  "use cache";
  cacheLife("minutes");
  try {
    const { items } = await getBooks({ sort, limit: String(limit), inStock: "true", ...(category ? { category } : {}) });
    return items;
  } catch {
    return [];
  }
}
