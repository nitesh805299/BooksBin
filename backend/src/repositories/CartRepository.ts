/**
 * CartRepository — `carts` aur `cart_items` tables.
 */
import type { Db } from "../config/prisma";
import type { Prisma } from "../generated/prisma/client";

const cartInclude = {
  items: {
    orderBy: { addedAt: "asc" },
    include: { book: { include: { category: true, inventory: true } } },
  },
} satisfies Prisma.CartInclude;

export type CartRecord = Prisma.CartGetPayload<{ include: typeof cartInclude }>;
export type CartItemRecord = CartRecord["items"][number];

export class CartRepository {
  constructor(private readonly db: Db) {}

  findByUserId(userId: string, db: Db = this.db): Promise<CartRecord | null> {
    return db.cart.findUnique({ where: { userId }, include: cartInclude });
  }

  /** User ka cart lao; na ho to bana do. `upsert` = update-ya-insert, ek hi safe step mein. */
  async getOrCreate(userId: string): Promise<CartRecord> {
    return this.db.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
      include: cartInclude,
    });
  }

  /**
   * Checkout transaction mein user ke cart ki row LOCK karta hai.
   * Agar customer "Place order" do baar jaldi-jaldi daba de, to doosri request pehli ke
   * khatam hone ka intezaar karti hai — aur tab tak cart khaali ho chuka hota hai.
   * Isse ek hi cart ke do orders nahi bante.
   */
  async lockForUser(userId: string, db: Db): Promise<void> {
    await db.$queryRaw`SELECT id FROM carts WHERE user_id = ${userId}::uuid FOR UPDATE`;
  }

  findItem(cartId: string, bookId: string) {
    return this.db.cartItem.findUnique({ where: { cartId_bookId: { cartId, bookId } } });
  }

  /** Item tabhi milta hai jab woh isi user ke cart ka ho (ownership check). */
  findItemForUser(itemId: string, userId: string) {
    return this.db.cartItem.findFirst({
      where: { id: itemId, cart: { userId } },
      include: { book: { include: { inventory: true } } },
    });
  }

  /** Book cart mein hai to quantity set karo, nahi hai to nayi line banao. */
  setItemQuantity(cartId: string, bookId: string, quantity: number) {
    return this.db.cartItem.upsert({
      where: { cartId_bookId: { cartId, bookId } },
      update: { quantity },
      create: { cartId, bookId, quantity },
    });
  }

  updateItemQuantity(itemId: string, quantity: number) {
    return this.db.cartItem.update({ where: { id: itemId }, data: { quantity } });
  }

  deleteItem(itemId: string) {
    return this.db.cartItem.delete({ where: { id: itemId } });
  }

  async clear(cartId: string, db: Db = this.db): Promise<void> {
    await db.cartItem.deleteMany({ where: { cartId } });
  }

  async countItems(userId: string): Promise<number> {
    const result = await this.db.cartItem.aggregate({
      where: { cart: { userId } },
      _sum: { quantity: true },
    });
    return result._sum.quantity ?? 0;
  }
}
