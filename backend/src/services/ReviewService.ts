/**
 * ReviewService — ratings aur reviews.
 *
 * Policy (v1): koi bhi signed-in customer review de sakta hai; har review pehle PENDING hota hai
 * aur Admin ke approve karne par hi dikhta hai. "Verified purchase" ka label tabhi lagta hai
 * jab order records mein us customer ka DELIVERED order us book ke liye ho.
 */
import type { ReviewStatus } from "../generated/prisma/client";
import type { BookRepository } from "../repositories/BookRepository";
import type { OrderRepository } from "../repositories/OrderRepository";
import type { ReviewRepository } from "../repositories/ReviewRepository";
import { AppError } from "../utils/AppError";
import { buildPaginationMeta } from "../utils/apiResponse";
import type { ReviewInput } from "../validators/catalogue.validators";

export interface ReviewDto {
  id: string;
  rating: number;
  reviewText: string | null;
  reviewerName: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface MyReviewDto {
  id: string;
  rating: number;
  reviewText: string | null;
  status: ReviewStatus;
}

/** Privacy: poora naam nahi, sirf "Asha K." */
function publicName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  const first = parts[0] ?? "Reader";
  const lastInitial = parts.length > 1 ? ` ${parts[parts.length - 1]?.charAt(0).toUpperCase()}.` : "";
  return `${first}${lastInitial}`;
}

export class ReviewService {
  constructor(
    private readonly reviews: ReviewRepository,
    private readonly books: BookRepository,
    private readonly orders: OrderRepository,
  ) {}

  async listForBook(bookId: string): Promise<ReviewDto[]> {
    const rows = await this.reviews.listApprovedForBook(bookId, 50);
    const verified = await this.orders.findVerifiedBuyers(bookId, rows.map((row) => row.userId));

    return rows.map((row) => ({
      id: row.id,
      rating: row.rating,
      reviewText: row.reviewText,
      reviewerName: publicName(row.user.fullName),
      verifiedPurchase: verified.has(row.userId),
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async getMine(userId: string, bookId: string): Promise<MyReviewDto | null> {
    const review = await this.reviews.findByUserAndBook(userId, bookId);
    return review ? { id: review.id, rating: review.rating, reviewText: review.reviewText, status: review.status } : null;
  }

  async submit(userId: string, bookId: string, input: ReviewInput): Promise<MyReviewDto> {
    const book = await this.books.findById(bookId);
    if (!book || book.status !== "ACTIVE") throw AppError.notFound("We could not find this book.", "BOOK_NOT_FOUND");

    const review = await this.reviews.upsert(userId, bookId, { rating: input.rating, reviewText: input.reviewText });
    return { id: review.id, rating: review.rating, reviewText: review.reviewText, status: review.status };
  }

  // ── Admin ──

  async listForModeration(options: { status?: ReviewStatus | undefined; page: number; limit: number }) {
    const { items, total } = await this.reviews.listForModeration(options);
    return {
      items: items.map((row) => ({
        id: row.id,
        rating: row.rating,
        reviewText: row.reviewText,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
        customer: row.user,
        book: row.book,
      })),
      meta: buildPaginationMeta(options.page, options.limit, total),
    };
  }

  async moderate(reviewId: string, status: ReviewStatus) {
    const row = await this.reviews.updateStatus(reviewId, status);
    return { id: row.id, status: row.status };
  }
}
