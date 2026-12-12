/**
 * WishlistRepository — `wishlists` aur `wishlist_items` tables.
 */
import type { Db } from "../config/prisma";
import type { Prisma } from "../generated/prisma/client";

const wishlistInclude = {
  items: {
    orderBy: { createdAt: "desc" },
    include: { book: { include: { category: true, inventory: true } } },
  },
} satisfies Prisma.WishlistInclude;

export type WishlistRecord = Prisma.WishlistGetPayload<{ include: typeof wishlistInclude }>;

export class WishlistRepository {
  constructor(private readonly db: Db) {}

  getOrCreate(userId: string): Promise<WishlistRecord> {
    return this.db.wishlist.upsert({
      where: { userId },
      update: {},
      create: { userId },
      include: wishlistInclude,
    });
  }

  /** Book pehle se saved ho to kuch nahi badalta — duplicate nahi banta. */
  addItem(wishlistId: string, bookId: string) {
    return this.db.wishlistItem.upsert({
      where: { wishlistId_bookId: { wishlistId, bookId } },
      update: {},
      create: { wishlistId, bookId },
    });
  }

  async removeItem(wishlistId: string, bookId: string): Promise<number> {
    const result = await this.db.wishlistItem.deleteMany({ where: { wishlistId, bookId } });
    return result.count;
  }
}
