/**
 * Server Components ke liye catalogue data (public, bina login ke).
 * Yeh code sirf Next.js server par chalta hai, isliye seedha BACKEND_URL ko call karta hai.
 */
import "server-only";
import type { BookDetail, BookSummary, Category, PaginationMeta, Review } from "@/types/api";

const BACKEND_URL = (process.env.BACKEND_URL ?? "http://localhost:5000").replace(/\/$/, "");

export class CatalogueUnavailableError extends Error {}

async function get<T>(path: string): Promise<{ data: T; meta?: PaginationMeta } | null> {
  let response: Response;
  try {
    response = await fetch(`${BACKEND_URL}/api${path}`, { headers: { Accept: "application/json" } });
  } catch {
    throw new CatalogueUnavailableError("The catalogue service is not reachable.");
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new CatalogueUnavailableError(`Catalogue request failed (${response.status}).`);
  return (await response.json()) as { data: T; meta?: PaginationMeta };
}

export async function getCategories(): Promise<Category[]> {
  return (await get<Category[]>("/categories"))?.data ?? [];
}

export interface BookQuery {
  search?: string;
  category?: string;
  minPrice?: string;
  maxPrice?: string;
  inStock?: string;
  sort?: string;
  page?: string;
  limit?: string;
}

export async function getBooks(query: BookQuery): Promise<{ items: BookSummary[]; meta: PaginationMeta }> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value);
  }
  const result = await get<BookSummary[]>(`/books?${params.toString()}`);
  return {
    items: result?.data ?? [],
    meta: result?.meta ?? { page: 1, limit: 24, total: 0, totalPages: 1 },
  };
}

export async function getBook(id: string): Promise<BookDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return (await get<BookDetail>(`/books/${id}`))?.data ?? null;
}

export async function getReviews(id: string): Promise<Review[]> {
  return (await get<Review[]>(`/books/${id}/reviews`))?.data ?? [];
}
