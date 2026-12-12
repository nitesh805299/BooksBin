import type { Request, Response } from "express";
import { currentUser } from "../middlewares/auth";
import type { CartService } from "../services/CartService";
import type { WishlistService } from "../services/WishlistService";
import { sendSuccess } from "../utils/apiResponse";
import { bookIdParamSchema } from "../validators/common.validators";
import {
  addCartItemSchema,
  cartItemParamSchema,
  updateCartItemSchema,
  wishlistItemSchema,
} from "../validators/commerce.validators";

export class CartController {
  constructor(private readonly cartService: CartService) {}

  get = async (req: Request, res: Response) => {
    sendSuccess(res, await this.cartService.getCart(currentUser(req).id));
  };

  addItem = async (req: Request, res: Response) => {
    const { bookId, quantity } = addCartItemSchema.parse(req.body);
    sendSuccess(res, await this.cartService.addItem(currentUser(req).id, bookId, quantity), 201);
  };

  updateItem = async (req: Request, res: Response) => {
    const { itemId } = cartItemParamSchema.parse(req.params);
    const { quantity } = updateCartItemSchema.parse(req.body);
    sendSuccess(res, await this.cartService.updateItem(currentUser(req).id, itemId, quantity));
  };

  removeItem = async (req: Request, res: Response) => {
    const { itemId } = cartItemParamSchema.parse(req.params);
    sendSuccess(res, await this.cartService.removeItem(currentUser(req).id, itemId));
  };

  clear = async (req: Request, res: Response) => {
    sendSuccess(res, await this.cartService.clear(currentUser(req).id));
  };
}

export class WishlistController {
  constructor(private readonly wishlistService: WishlistService) {}

  get = async (req: Request, res: Response) => {
    sendSuccess(res, await this.wishlistService.getWishlist(currentUser(req).id));
  };

  addItem = async (req: Request, res: Response) => {
    const { bookId } = wishlistItemSchema.parse(req.body);
    sendSuccess(res, await this.wishlistService.addItem(currentUser(req).id, bookId), 201);
  };

  removeItem = async (req: Request, res: Response) => {
    const { bookId } = bookIdParamSchema.parse(req.params);
    sendSuccess(res, await this.wishlistService.removeItem(currentUser(req).id, bookId));
  };

  moveToCart = async (req: Request, res: Response) => {
    const { bookId } = bookIdParamSchema.parse(req.params);
    sendSuccess(res, await this.wishlistService.moveToCart(currentUser(req).id, bookId));
  };
}
