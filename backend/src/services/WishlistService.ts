/**
 * WishlistService — "baad ke liye save karo" list.
 */
import { type CartDto } from "../models/cart.model";
import { type WishlistDto, toWishlistDto } from "../models/cart.model";
import type { BookRepository } from "../repositories/BookRepository";
import type { WishlistRepository } from "../repositories/WishlistRepository";
import { AppError } from "../utils/AppError";
import type { CartService } from "./CartService";

export class WishlistService {
  constructor(
    private readonly wishlists: WishlistRepository,
    private readonly books: BookRepository,
    private readonly cartService: CartService,
  ) {}

  async getWishlist(userId: string): Promise<WishlistDto> {
    return toWishlistDto(await this.wishlists.getOrCreate(userId));
  }

  async addItem(userId: string, bookId: string): Promise<WishlistDto> {
    const book = await this.books.findById(bookId);
    if (!book || book.status !== "ACTIVE") {
      throw AppError.notFound("This book is not available.", "BOOK_NOT_FOUND");
    }
    const wishlist = await this.wishlists.getOrCreate(userId);
    await this.wishlists.addItem(wishlist.id, bookId);
    return this.getWishlist(userId);
  }

  async removeItem(userId: string, bookId: string): Promise<WishlistDto> {
    const wishlist = await this.wishlists.getOrCreate(userId);
    await this.wishlists.removeItem(wishlist.id, bookId);
    return this.getWishlist(userId);
  }

  /** Wishlist ki book cart mein daalo, phir wishlist se hatao. */
  async moveToCart(userId: string, bookId: string): Promise<{ cart: CartDto; wishlist: WishlistDto }> {
    const cart = await this.cartService.addItem(userId, bookId, 1);
    const wishlist = await this.removeItem(userId, bookId);
    return { cart, wishlist };
  }
}
