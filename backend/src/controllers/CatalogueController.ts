import type { Request, Response } from "express";
import { currentUser } from "../middlewares/auth";
import type { CatalogueService } from "../services/CatalogueService";
import type { ReviewService } from "../services/ReviewService";
import { sendSuccess } from "../utils/apiResponse";
import { listBooksQuerySchema, reviewSchema } from "../validators/catalogue.validators";
import { idParamSchema } from "../validators/common.validators";

export class CatalogueController {
  constructor(
    private readonly catalogueService: CatalogueService,
    private readonly reviewService: ReviewService,
  ) {}

  listCategories = async (_req: Request, res: Response) => {
    sendSuccess(res, await this.catalogueService.listCategories());
  };

  /** GET /api/books?search=&category=&minPrice=&maxPrice=&inStock=&sort=&page=&limit= */
  listBooks = async (req: Request, res: Response) => {
    const query = listBooksQuerySchema.parse(req.query);
    const { items, meta } = await this.catalogueService.listBooks(query);
    sendSuccess(res, items, 200, meta);
  };

  getBook = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    sendSuccess(res, await this.catalogueService.getBook(id));
  };

  listReviews = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    sendSuccess(res, await this.reviewService.listForBook(id));
  };

  getMyReview = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    sendSuccess(res, await this.reviewService.getMine(currentUser(req).id, id));
  };

  submitReview = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    const input = reviewSchema.parse(req.body);
    sendSuccess(res, await this.reviewService.submit(currentUser(req).id, id, input), 201);
  };
}
