import type { Request, Response } from "express";
import { currentUser } from "../middlewares/auth";
import type { OrderService } from "../services/OrderService";
import type { PaymentService } from "../services/PaymentService";
import { AppError } from "../utils/AppError";
import { sendSuccess } from "../utils/apiResponse";
import { idParamSchema, paginationSchema } from "../validators/common.validators";
import {
  createPaymentSchema,
  orderPreviewSchema,
  placeOrderSchema,
  simulatePaymentSchema,
} from "../validators/commerce.validators";

export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  preview = async (req: Request, res: Response) => {
    const { couponCode } = orderPreviewSchema.parse(req.body ?? {});
    sendSuccess(res, await this.orderService.preview(currentUser(req).id, couponCode));
  };

  place = async (req: Request, res: Response) => {
    const input = placeOrderSchema.parse(req.body);
    sendSuccess(res, await this.orderService.placeOrder(currentUser(req), input), 201);
  };

  list = async (req: Request, res: Response) => {
    const { page, limit } = paginationSchema.parse(req.query);
    const { items, meta } = await this.orderService.listForUser(currentUser(req).id, page, limit);
    sendSuccess(res, items, 200, meta);
  };

  get = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    sendSuccess(res, await this.orderService.getForUser(currentUser(req).id, id));
  };

  cancel = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    sendSuccess(res, await this.orderService.cancelByCustomer(currentUser(req), id));
  };
}

export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  config = (_req: Request, res: Response) => {
    sendSuccess(res, this.paymentService.getConfig());
  };

  create = async (req: Request, res: Response) => {
    const { orderId } = createPaymentSchema.parse(req.body);
    sendSuccess(res, await this.paymentService.createPayment(currentUser(req).id, orderId), 201);
  };

  /**
   * Gateway yahan call karta hai (customer ka browser nahi). Is route par `express.raw()` laga hai,
   * isliye req.body ek Buffer hai — signature check ke liye original bytes chahiye.
   */
  webhook = async (req: Request, res: Response) => {
    if (!Buffer.isBuffer(req.body)) {
      throw AppError.badRequest("Malformed webhook payload.", "INVALID_WEBHOOK_PAYLOAD");
    }
    const result = await this.paymentService.handleWebhook(req.body, req.get("x-webhook-signature"));
    sendSuccess(res, { received: true, duplicate: result.duplicate });
  };

  /** Demo gateway ka "Pay" button. Sirf PAYMENT_PROVIDER=demo par kaam karta hai. */
  simulate = async (req: Request, res: Response) => {
    const { orderId, outcome } = simulatePaymentSchema.parse(req.body);
    const result = await this.paymentService.simulateGatewayCallback(currentUser(req).id, orderId, outcome);
    sendSuccess(res, { received: true, duplicate: result.duplicate });
  };
}
