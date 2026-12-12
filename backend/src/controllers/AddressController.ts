import type { Request, Response } from "express";
import { currentUser } from "../middlewares/auth";
import type { AddressService } from "../services/AddressService";
import { sendSuccess } from "../utils/apiResponse";
import { addressSchema } from "../validators/auth.validators";
import { idParamSchema } from "../validators/common.validators";

export class AddressController {
  constructor(private readonly addressService: AddressService) {}

  list = async (req: Request, res: Response) => {
    sendSuccess(res, await this.addressService.list(currentUser(req).id));
  };

  create = async (req: Request, res: Response) => {
    const input = addressSchema.parse(req.body);
    sendSuccess(res, await this.addressService.create(currentUser(req).id, input), 201);
  };

  update = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    const input = addressSchema.parse(req.body);
    sendSuccess(res, await this.addressService.update(currentUser(req).id, id, input));
  };

  remove = async (req: Request, res: Response) => {
    const { id } = idParamSchema.parse(req.params);
    await this.addressService.remove(currentUser(req).id, id);
    sendSuccess(res, { deleted: true });
  };
}
