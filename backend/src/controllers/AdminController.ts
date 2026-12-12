/**
 * Admin ke saare endpoints ke controllers.
 * In sab routes par pehle requireAuth + requireAdmin chalta hai (routes/admin.routes.ts dekho),
 * isliye yahan har method mein role check dobara likhne ki zaroorat nahi.
 */
import type { Request, Response } from "express";
import { currentUser } from "../middlewares/auth";
import type { AdminCatalogueService } from "../services/AdminCatalogueService";
import type { AdminService } from "../services/AdminService";
import type { OrderService } from "../services/OrderService";
import type { ReviewService } from "../services/ReviewService";
import { sendSuccess } from "../utils/apiResponse";
import {
  adjustInventorySchema,
  adminListBooksQuerySchema,
  adminReviewsQuerySchema,
  bookStatusSchema,
  categorySchema,
  createBookSchema,
  moderateReviewSchema,
  updateBookSchema,
  updateCategorySchema,
} from "../validators/catalogue.validators";
import { bookIdParamSchema, idParamSchema } from "../validators/common.validators";
import {
  adminCustomersQuerySchema,
  adminOrdersQuerySchema,
  createCouponSchema,
  updateCouponSchema,
  updateOrderStatusSchema,
} from "../validators/commerce.validators";

export class AdminCatalogueController {
  constructor(private readonly catalogue: AdminCatalogueService) {}

  listBooks = async (req: Request, res: Response) => {
    const query = adminListBooksQuerySchema.parse(req.query);
    const { items, meta } = await this.catalogue.listBooks(query);
    sendSuccess(res, items, 200, meta);
  };

  getBook = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    sendSuccess(res, await this.catalogue.getBook(id));
  };

  createBook = async (req: Request, res: Response) => {
    const input = createBookSchema.parse(req.body);
    sendSuccess(res, await this.catalogue.createBook(currentUser(req).id, input), 201);
  };

  updateBook = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    const input = updateBookSchema.parse(req.body);
    sendSuccess(res, await this.catalogue.updateBook(id, input));
  };

  setBookStatus = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    const { status } = bookStatusSchema.parse(req.body);
    sendSuccess(res, await this.catalogue.setBookStatus(id, status));
  };

  /** DELETE = archive. Row kabhi delete nahi hoti (order history ke liye). */
  archiveBook = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    sendSuccess(res, await this.catalogue.setBookStatus(id, "ARCHIVED"));
  };

  listCategories = async (_req: Request, res: Response) => {
    sendSuccess(res, await this.catalogue.listCategories());
  };

  createCategory = async (req: Request, res: Response) => {
    const input = categorySchema.parse(req.body);
    sendSuccess(res, await this.catalogue.createCategory(input), 201);
  };

  updateCategory = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    const input = updateCategorySchema.parse(req.body);
    sendSuccess(res, await this.catalogue.updateCategory(id, input));
  };

  adjustInventory = async (req: Request, res: Response) => {
    const { bookId } = bookIdParamSchema.parse(req.params);
    const input = adjustInventorySchema.parse(req.body);
    sendSuccess(res, await this.catalogue.adjustInventory(currentUser(req).id, bookId, input));
  };

  listMovements = async (req: Request, res: Response) => {
    const { bookId } = bookIdParamSchema.parse(req.params);
    sendSuccess(res, await this.catalogue.listMovements(bookId));
  };
}

export class AdminOrderController {
  constructor(private readonly orderService: OrderService) {}

  list = async (req: Request, res: Response) => {
    const query = adminOrdersQuerySchema.parse(req.query);
    const { items, meta } = await this.orderService.listAll(query);
    sendSuccess(res, items, 200, meta);
  };

  get = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    sendSuccess(res, await this.orderService.getForAdmin(id));
  };

  updateStatus = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    const { status, note } = updateOrderStatusSchema.parse(req.body);
    sendSuccess(res, await this.orderService.changeStatusByAdmin(currentUser(req), id, status, note));
  };
}

export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly reviewService: ReviewService,
  ) {}

  dashboard = async (_req: Request, res: Response) => {
    sendSuccess(res, await this.adminService.getDashboard());
  };

  listCustomers = async (req: Request, res: Response) => {
    const query = adminCustomersQuerySchema.parse(req.query);
    const { items, meta } = await this.adminService.listCustomers(query);
    sendSuccess(res, items, 200, meta);
  };

  listCoupons = async (_req: Request, res: Response) => {
    sendSuccess(res, await this.adminService.listCoupons());
  };

  createCoupon = async (req: Request, res: Response) => {
    const input = createCouponSchema.parse(req.body);
    sendSuccess(res, await this.adminService.createCoupon(input), 201);
  };

  updateCoupon = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    const input = updateCouponSchema.parse(req.body);
    sendSuccess(res, await this.adminService.updateCoupon(id, input));
  };

  listReviews = async (req: Request, res: Response) => {
    const query = adminReviewsQuerySchema.parse(req.query);
    const { items, meta } = await this.reviewService.listForModeration(query);
    sendSuccess(res, items, 200, meta);
  };

  moderateReview = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    const { status } = moderateReviewSchema.parse(req.body);
    sendSuccess(res, await this.reviewService.moderate(id, status));
  };
}
