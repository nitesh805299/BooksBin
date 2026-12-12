/**
 * BookRepository — `books` table ke database operations (search, filter, sort, CRUD).
 */
import type { Db } from "../config/prisma";
import type { BookStatus, Prisma } from "../generated/prisma/client";
import type { DecimalInput } from "../utils/money";

/** Book ke saath hamesha uski category aur stock record bhi laate hain. */
const bookInclude = { category: true, inventory: true } satisfies Prisma.BookInclude;

export type BookRecord = Prisma.BookGetPayload<{ include: typeof bookInclude }>;

export type BookSort = "newest" | "price_asc" | "price_desc" | "title" | "popularity";

export interface BookFilters {
  search?: string | undefined;
  categorySlug?: string | undefined;
  categoryId?: string | undefined;
  minPrice?: number | undefined;
  maxPrice?: number | undefined;
  inStock?: boolean | undefined;
  status?: BookStatus | undefined;
  /** true = customer catalogue (sirf ACTIVE books, sirf active categories). */
  publicOnly: boolean;
}

export interface BookWriteData {
  categoryId: string;
  title: string;
  subtitle?: string | null;
  authorName: string;
  publisher?: string | null;
  isbn10?: string | null;
  isbn13?: string | null;
  language?: string | null;
  description?: string | null;
  coverImageUrl?: string | null;
  mrp: DecimalInput;
  sellingPrice: DecimalInput;
  status?: BookStatus;
}

const SORTS: Record<BookSort, Prisma.BookOrderByWithRelationInput[]> = {
  newest: [{ createdAt: "desc" }, { id: "asc" }],
  price_asc: [{ sellingPrice: "asc" }, { id: "asc" }],
  price_desc: [{ sellingPrice: "desc" }, { id: "asc" }],
  title: [{ title: "asc" }, { id: "asc" }],
  // Popularity = yeh book kitne orders mein aayi hai.
  popularity: [{ orderItems: { _count: "desc" } }, { createdAt: "desc" }, { id: "asc" }],
};

export class BookRepository {
  constructor(private readonly db: Db) {}

  /** Filters ko Prisma ke `where` object mein badalta hai. */
  private buildWhere(filters: BookFilters): Prisma.BookWhereInput {
    const and: Prisma.BookWhereInput[] = [];

    if (filters.publicOnly) {
      and.push({ status: "ACTIVE", category: { isActive: true } });
    } else if (filters.status) {
      and.push({ status: filters.status });
    }

    if (filters.search) {
      // "insensitive" = bade/chhote akshar ka farq nahi. Title ya author, dono mein dhoondho.
      and.push({
        OR: [
          { title: { contains: filters.search, mode: "insensitive" } },
          { authorName: { contains: filters.search, mode: "insensitive" } },
          { isbn13: { equals: filters.search } },
        ],
      });
    }

    if (filters.categorySlug) and.push({ category: { slug: filters.categorySlug } });
    if (filters.categoryId) and.push({ categoryId: filters.categoryId });

    if (filters.minPrice !== undefined) and.push({ sellingPrice: { gte: filters.minPrice } });
    if (filters.maxPrice !== undefined) and.push({ sellingPrice: { lte: filters.maxPrice } });

    if (filters.inStock) {
      // quantity_on_hand > quantity_reserved  => kam se kam 1 copy available hai.
      and.push({
        inventory: { is: { quantityOnHand: { gt: this.db.inventory.fields.quantityReserved } } },
      });
    }

    return and.length > 0 ? { AND: and } : {};
  }

  async findMany(filters: BookFilters, sort: BookSort, page: number, limit: number) {
    const where = this.buildWhere(filters);

    // Do queries ek saath: is page ki books + total ginti (pagination ke liye).
    const [items, total] = await Promise.all([
      this.db.book.findMany({
        where,
        include: bookInclude,
        orderBy: SORTS[sort],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.db.book.count({ where }),
    ]);

    return { items, total };
  }

  findById(id: string, db: Db = this.db): Promise<BookRecord | null> {
    return db.book.findUnique({ where: { id }, include: bookInclude });
  }

  /** Usi category ki doosri ACTIVE books ("Related books"). */
  findRelated(book: { id: string; categoryId: string }, limit: number): Promise<BookRecord[]> {
    return this.db.book.findMany({
      where: { categoryId: book.categoryId, status: "ACTIVE", id: { not: book.id } },
      include: bookInclude,
      orderBy: [{ orderItems: { _count: "desc" } }, { createdAt: "desc" }],
      take: limit,
    });
  }

  create(data: BookWriteData, db: Db = this.db): Promise<BookRecord> {
    return db.book.create({ data: { ...data, source: "MANUAL" }, include: bookInclude });
  }

  update(id: string, data: Partial<BookWriteData>): Promise<BookRecord> {
    return this.db.book.update({ where: { id }, data, include: bookInclude });
  }

  async countByStatus(): Promise<Record<BookStatus, number>> {
    const rows = await this.db.book.groupBy({ by: ["status"], _count: { _all: true } });
    const counts: Record<BookStatus, number> = { DRAFT: 0, ACTIVE: 0, ARCHIVED: 0 };
    for (const row of rows) counts[row.status] = row._count._all;
    return counts;
  }
}
