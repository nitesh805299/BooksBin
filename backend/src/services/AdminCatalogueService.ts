/**
 * AdminCatalogueService — Admin ke liye books, categories aur stock ka management.
 * (Yeh sab methods sirf requireAdmin middleware ke peeche se call hote hain.)
 */
import type { TransactionRunner } from "../config/prisma";
import { type AdminBookDto, type CategoryDto, toAdminBook, toCategoryDto } from "../models/book.model";
import type { BookRepository } from "../repositories/BookRepository";
import type { CategoryRepository } from "../repositories/CategoryRepository";
import type { InventoryRepository } from "../repositories/InventoryRepository";
import { AppError } from "../utils/AppError";
import { type PaginationMeta, buildPaginationMeta } from "../utils/apiResponse";
import { slugify } from "../utils/identifiers";
import type {
  AdjustInventoryInput,
  AdminListBooksQuery,
  CategoryInput,
  CreateBookInput,
  UpdateBookInput,
  UpdateCategoryInput,
} from "../validators/catalogue.validators";

export class AdminCatalogueService {
  constructor(
    private readonly books: BookRepository,
    private readonly categories: CategoryRepository,
    private readonly inventory: InventoryRepository,
    private readonly transaction: TransactionRunner,
  ) {}

  // ───────────────────────────── Books ─────────────────────────────

  async listBooks(query: AdminListBooksQuery): Promise<{ items: AdminBookDto[]; meta: PaginationMeta }> {
    const { items, total } = await this.books.findMany(
      { publicOnly: false, search: query.search, categoryId: query.categoryId, status: query.status },
      query.sort,
      query.page,
      query.limit,
    );
    return { items: items.map(toAdminBook), meta: buildPaginationMeta(query.page, query.limit, total) };
  }

  async getBook(bookId: string): Promise<AdminBookDto> {
    const book = await this.books.findById(bookId);
    if (!book) throw AppError.notFound("Book not found.", "BOOK_NOT_FOUND");
    return toAdminBook(book);
  }

  /**
   * Nayi book banana = 3 cheezein ek saath: book row, uska inventory row, aur (agar stock diya hai)
   * ek RECEIPT movement. Teeno ek transaction mein, taaki bina stock-record ki book kabhi na bane.
   */
  async createBook(adminId: string, input: CreateBookInput): Promise<AdminBookDto> {
    await this.requireCategory(input.categoryId);
    const { initialStock, reorderLevel, ...bookData } = input;

    const bookId = await this.transaction(async (tx) => {
      const book = await this.books.create(bookData, tx);
      await this.inventory.createForBook(book.id, initialStock, reorderLevel, tx);
      if (initialStock > 0) {
        await this.inventory.addMovement(
          { bookId: book.id, movementType: "RECEIPT", quantityChange: initialStock, note: "Opening stock", createdBy: adminId },
          tx,
        );
      }
      return book.id;
    });

    return this.getBook(bookId);
  }

  async updateBook(bookId: string, input: UpdateBookInput): Promise<AdminBookDto> {
    const existing = await this.books.findById(bookId);
    if (!existing) throw AppError.notFound("Book not found.", "BOOK_NOT_FOUND");
    if (input.categoryId) await this.requireCategory(input.categoryId);

    const { reorderLevel, ...bookData } = input;
    await this.books.update(bookId, bookData);
    await this.inventory.setReorderLevel(bookId, reorderLevel);

    return this.getBook(bookId);
  }

  /**
   * "Delete" asal mein ARCHIVE hai. Book purane orders se judi ho sakti hai, isliye row
   * kabhi delete nahi hoti — bas customers ko dikhna band ho jati hai.
   */
  async setBookStatus(bookId: string, status: "DRAFT" | "ACTIVE" | "ARCHIVED"): Promise<AdminBookDto> {
    const existing = await this.books.findById(bookId);
    if (!existing) throw AppError.notFound("Book not found.", "BOOK_NOT_FOUND");
    await this.books.update(bookId, { status });
    return this.getBook(bookId);
  }

  // ───────────────────────────── Categories ─────────────────────────────

  async listCategories(): Promise<CategoryDto[]> {
    const rows = await this.categories.listWithBookCounts({ includeInactive: true });
    return rows.map((row) => toCategoryDto(row, row._count.books));
  }

  async createCategory(input: CategoryInput): Promise<CategoryDto> {
    const slug = slugify(input.name);
    if (!slug) throw AppError.badRequest("Category name must contain letters or numbers.");
    if (await this.categories.findBySlug(slug)) {
      throw AppError.conflict("A category with this name already exists.", "CATEGORY_EXISTS");
    }
    return toCategoryDto(await this.categories.create({ ...input, slug }));
  }

  async updateCategory(categoryId: string, input: UpdateCategoryInput): Promise<CategoryDto> {
    const existing = await this.categories.findById(categoryId);
    if (!existing) throw AppError.notFound("Category not found.", "CATEGORY_NOT_FOUND");

    // Slug jaan-boojh kar nahi badalta — purane links (/shop?category=...) tootne nahi chahiye.
    return toCategoryDto(await this.categories.update(categoryId, input));
  }

  // ───────────────────────────── Inventory ─────────────────────────────

  /**
   * Stock adjust karna: inventory ka number badlo + movement record likho — dono ek transaction mein.
   * Isse "stock badla par kisi ko pata nahi kyun" wali situation kabhi nahi aati.
   */
  async adjustInventory(adminId: string, bookId: string, input: AdjustInventoryInput): Promise<AdminBookDto> {
    const book = await this.books.findById(bookId);
    if (!book) throw AppError.notFound("Book not found.", "BOOK_NOT_FOUND");

    await this.transaction(async (tx) => {
      const adjusted = await this.inventory.adjustOnHand(bookId, input.quantityChange, tx);
      if (!adjusted) {
        throw AppError.conflict(
          "Stock cannot go below the number of copies already reserved for customer orders.",
          "STOCK_BELOW_RESERVED",
        );
      }
      await this.inventory.addMovement(
        {
          bookId,
          movementType: input.movementType,
          quantityChange: input.quantityChange,
          referenceType: "ADMIN_ADJUSTMENT",
          note: input.note,
          createdBy: adminId,
        },
        tx,
      );
    });

    return this.getBook(bookId);
  }

  async listMovements(bookId: string) {
    const rows = await this.inventory.listMovements(bookId, 50);
    return rows.map((row) => ({
      id: row.id,
      movementType: row.movementType,
      quantityChange: row.quantityChange,
      note: row.note,
      referenceType: row.referenceType,
      actorName: row.actor?.fullName ?? "System",
      createdAt: row.createdAt.toISOString(),
    }));
  }

  private async requireCategory(categoryId: string): Promise<void> {
    if (!(await this.categories.findById(categoryId))) {
      throw AppError.badRequest("Choose a valid category.", "CATEGORY_NOT_FOUND");
    }
  }
}
