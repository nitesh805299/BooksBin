/**
 * CategoryRepository — `categories` table.
 */
import type { Db } from "../config/prisma";
import type { Category } from "../generated/prisma/client";

export interface CategoryData {
  name: string;
  slug: string;
  description?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

export class CategoryRepository {
  constructor(private readonly db: Db) {}

  /** Categories, har ek mein kitni ACTIVE books hain uski ginti ke saath. */
  listWithBookCounts(options: { includeInactive: boolean }) {
    return this.db.category.findMany({
      where: options.includeInactive ? {} : { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { books: { where: { status: "ACTIVE" } } } } },
    });
  }

  findById(id: string): Promise<Category | null> {
    return this.db.category.findUnique({ where: { id } });
  }

  findBySlug(slug: string): Promise<Category | null> {
    return this.db.category.findUnique({ where: { slug } });
  }

  create(data: CategoryData): Promise<Category> {
    return this.db.category.create({ data });
  }

  update(id: string, data: Partial<CategoryData>): Promise<Category> {
    return this.db.category.update({ where: { id }, data });
  }
}
