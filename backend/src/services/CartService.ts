/**
 * CartService — shopping cart ke rules.
 *
 * Yaad rakho: cart mein book hona stock ki guarantee nahi hai. Cart sirf ek "list" hai;
 * asli stock check aur reservation checkout ke time OrderService mein hota hai.
 */
import { type CartDto, toCartDto } from "../models/cart.model";
import { stockInfo } from "../models/book.model";
import type { BookRepository } from "../repositories/BookRepository";
import type { CartRepository } from "../repositories/CartRepository";
import { AppError } from "../utils/AppError";
import { MAX_QUANTITY_PER_ITEM } from "../validators/commerce.validators";

export class CartService {
  constructor(
    private readonly carts: CartRepository,
    private readonly books: BookRepository,
  ) {}

  async getCart(userId: string): Promise<CartDto> {
    return toCartDto(await this.carts.getOrCreate(userId));
  }

  /** Book cart mein jodo. Pehle se ho to quantity badhao. */
  async addItem(userId: string, bookId: string, quantity: number): Promise<CartDto> {
    const book = await this.books.findById(bookId);
    if (!book || book.status !== "ACTIVE") {
      throw AppError.notFound("This book is not available.", "BOOK_NOT_FOUND");
    }

    const cart = await this.carts.getOrCreate(userId);
    const existing = cart.items.find((item) => item.bookId === bookId);
    const newQuantity = (existing?.quantity ?? 0) + quantity;

    this.assertQuantityAllowed(newQuantity, stockInfo(book.inventory).availableStock);

    await this.carts.setItemQuantity(cart.id, bookId, newQuantity);
    return this.getCart(userId);
  }

  async updateItem(userId: string, itemId: string, quantity: number): Promise<CartDto> {
    const item = await this.carts.findItemForUser(itemId, userId);
    if (!item) throw AppError.notFound("Cart item not found.");

    this.assertQuantityAllowed(quantity, stockInfo(item.book.inventory).availableStock);

    await this.carts.updateItemQuantity(itemId, quantity);
    return this.getCart(userId);
  }

  async removeItem(userId: string, itemId: string): Promise<CartDto> {
    const item = await this.carts.findItemForUser(itemId, userId);
    if (!item) throw AppError.notFound("Cart item not found.");
    await this.carts.deleteItem(itemId);
    return this.getCart(userId);
  }

  async clear(userId: string): Promise<CartDto> {
    const cart = await this.carts.getOrCreate(userId);
    await this.carts.clear(cart.id);
    return this.getCart(userId);
  }

  private assertQuantityAllowed(quantity: number, availableStock: number): void {
    if (availableStock <= 0) {
      throw AppError.conflict("This book is out of stock.", "OUT_OF_STOCK");
    }
    if (quantity > MAX_QUANTITY_PER_ITEM) {
      throw AppError.badRequest(`You can order at most ${MAX_QUANTITY_PER_ITEM} copies of one book.`, "QUANTITY_LIMIT");
    }
    if (quantity > availableStock) {
      throw AppError.conflict(
        availableStock === 1 ? "Only 1 copy is available." : `Only ${availableStock} copies are available.`,
        "INSUFFICIENT_STOCK",
        { availableStock },
      );
    }
  }
}
