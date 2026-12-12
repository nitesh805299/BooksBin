/**
 * ReviewRepository — `reviews` table.
 */
import type { Db } from "../config/prisma";
import type { Prisma, ReviewStatus } from "../generated/prisma/client";

export interface RatingSummary {
  average: number | null;
  count: number;
}

const reviewInclude = {
  user: { select: { id: true, fullName: true } },
} satisfies Prisma.ReviewInclude;

export type ReviewRecord = Prisma.ReviewGetPayload<{ include: typeof reviewInclude }>;

const adminReviewInclude = {
  user: { select: { id: true, fullName: true, email: true } },
  book: { select: { id: true, title: true } },
} satisfies Prisma.ReviewInclude;

export type AdminReviewRecord = Prisma.ReviewGetPayload<{ include: typeof adminReviewInclude }>;

export class ReviewRepository {
  constructor(private readonly db: Db) {}

  /** Customers ko sirf APPROVED reviews dikhte hain. */
  listApprovedForBook(bookId: string, limit: number): Promise<ReviewRecord[]> {
    return this.db.review.findMany({
      where: { bookId, status: "APPROVED" },
      include: reviewInclude,
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  }

  findByUserAndBook(userId: string, bookId: string) {
    return this.db.review.findUnique({ where: { userId_bookId: { userId, bookId } } });
  }

  /** Naya review banao ya purana badlo. Dono haalat mein dobara moderation (PENDING) mein jata hai. */
  upsert(userId: string, bookId: string, data: { rating: number; reviewText: string | null }) {
    return this.db.review.upsert({
      where: { userId_bookId: { userId, bookId } },
      update: { ...data, status: "PENDING" },
      create: { userId, bookId, ...data, status: "PENDING" },
    });
  }

  /** Kai books ki average rating ek hi query mein (GROUP BY). */
  async ratingSummaries(bookIds: string[]): Promise<Map<string, RatingSummary>> {
    const summaries = new Map<string, RatingSummary>();
    if (bookIds.length === 0) return summaries;

    const rows = await this.db.review.groupBy({
      by: ["bookId"],
      where: { bookId: { in: bookIds }, status: "APPROVED" },
      _avg: { rating: true },
      _count: { _all: true },
    });

    for (const row of rows) {
      summaries.set(row.bookId, {
        average: row._avg.rating === null ? null : Math.round(row._avg.rating * 10) / 10,
        count: row._count._all,
      });
    }
    return summaries;
  }

  async listForModeration(options: { status?: ReviewStatus | undefined; page: number; limit: number }) {
    const where: Prisma.ReviewWhereInput = options.status ? { status: options.status } : {};
    const [items, total] = await Promise.all([
      this.db.review.findMany({
        where,
        include: adminReviewInclude,
        orderBy: { createdAt: "desc" },
        skip: (options.page - 1) * options.limit,
        take: options.limit,
      }),
      this.db.review.count({ where }),
    ]);
    return { items, total };
  }

  updateStatus(id: string, status: ReviewStatus): Promise<AdminReviewRecord> {
    return this.db.review.update({ where: { id }, data: { status }, include: adminReviewInclude });
  }
}
