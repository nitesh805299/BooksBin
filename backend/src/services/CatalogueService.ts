/**
 * CatalogueService — customers ke liye books aur categories dikhana (browse, search, filter, details).
 * Admin ke catalogue operations AdminCatalogueService mein hain.
 */
import {
  type BookDetailDto,
  type BookSummaryDto,
  type CategoryDto,
  toBookDetail,
  toBookSummary,
  toCategoryDto,
} from "../models/book.model";
import type { BookRepository } from "../repositories/BookRepository";
import type { CategoryRepository } from "../repositories/CategoryRepository";
import type { ReviewRepository } from "../repositories/ReviewRepository";
import { AppError } from "../utils/AppError";
import { type PaginationMeta, buildPaginationMeta } from "../utils/apiResponse";
import type { ListBooksQuery } from "../validators/catalogue.validators";

const RELATED_BOOKS = 6;

export class CatalogueService {
  constructor(
    private readonly books: BookRepository,
    private readonly categories: CategoryRepository,
    private readonly reviews: ReviewRepository,
  ) {}

  async listCategories(): Promise<CategoryDto[]> {
    const rows = await this.categories.listWithBookCounts({ includeInactive: false });
    return rows.map((row) => toCategoryDto(row, row._count.books));
  }

  async listBooks(query: ListBooksQuery): Promise<{ items: BookSummaryDto[]; meta: PaginationMeta }> {
    const { items, total } = await this.books.findMany(
      {
        publicOnly: true,
        search: query.search,
        categorySlug: query.category,
        minPrice: query.minPrice,
        maxPrice: query.maxPrice,
        inStock: query.inStock,
      },
      query.sort,
      query.page,
      query.limit,
    );

    const ratings = await this.reviews.ratingSummaries(items.map((book) => book.id));

    return {
      items: items.map((book) => toBookSummary(book, ratings.get(book.id))),
      meta: buildPaginationMeta(query.page, query.limit, total),
    };
  }

  async getBook(bookId: string): Promise<BookDetailDto> {
    const book = await this.books.findById(bookId);
    // DRAFT ya ARCHIVED book customer ke liye "exist hi nahi karti".
    if (!book || book.status !== "ACTIVE" || !book.category.isActive) {
      throw AppError.notFound("We could not find this book.", "BOOK_NOT_FOUND");
    }

    const related = await this.books.findRelated(book, RELATED_BOOKS);
    const ratings = await this.reviews.ratingSummaries([book.id, ...related.map((item) => item.id)]);

    return toBookDetail(
      book,
      ratings.get(book.id) ?? { average: null, count: 0 },
      related.map((item) => toBookSummary(item, ratings.get(item.id))),
    );
  }
}
