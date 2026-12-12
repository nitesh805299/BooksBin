/**
 * AddressService — customer ke delivery addresses.
 */
import type { TransactionRunner } from "../config/prisma";
import { type AddressDto, toAddressDto } from "../models/user.model";
import type { AddressRepository } from "../repositories/AddressRepository";
import { AppError } from "../utils/AppError";
import type { AddressInput } from "../validators/auth.validators";

const MAX_ADDRESSES = 10;

export class AddressService {
  constructor(
    private readonly addresses: AddressRepository,
    private readonly transaction: TransactionRunner,
  ) {}

  async list(userId: string): Promise<AddressDto[]> {
    const rows = await this.addresses.listForUser(userId);
    return rows.map(toAddressDto);
  }

  async create(userId: string, input: AddressInput): Promise<AddressDto> {
    const count = await this.addresses.countForUser(userId);
    if (count >= MAX_ADDRESSES) {
      throw AppError.badRequest(`You can save at most ${MAX_ADDRESSES} addresses.`, "ADDRESS_LIMIT");
    }
    // Pehla address apne aap default ban jata hai.
    const isDefault = input.isDefault || count === 0;

    // "Purana default hatao" aur "naya banao" dono ek saath hone chahiye — isliye transaction.
    const address = await this.transaction(async (tx) => {
      if (isDefault) await this.addresses.clearDefault(userId, tx);
      return this.addresses.create(userId, { ...input, isDefault }, tx);
    });
    return toAddressDto(address);
  }

  async update(userId: string, addressId: string, input: AddressInput): Promise<AddressDto> {
    const existing = await this.addresses.findForUser(addressId, userId);
    if (!existing) throw AppError.notFound("Address not found.");

    const address = await this.transaction(async (tx) => {
      if (input.isDefault) await this.addresses.clearDefault(userId, tx);
      // Default address ka default-nishaan sirf doosre ko default bana kar hi hatta hai.
      return this.addresses.update(addressId, { ...input, isDefault: input.isDefault || existing.isDefault }, tx);
    });
    return toAddressDto(address);
  }

  async remove(userId: string, addressId: string): Promise<void> {
    const existing = await this.addresses.findForUser(addressId, userId);
    if (!existing) throw AppError.notFound("Address not found.");
    // Purane orders safe hain: unke paas address ka apna snapshot hai, aur FK "SET NULL" hai.
    await this.addresses.delete(addressId);
  }
}
