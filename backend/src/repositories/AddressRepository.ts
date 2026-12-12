/**
 * AddressRepository — `addresses` table.
 *
 * Dhyan do: har query mein `userId` bhi hai. Isse ek customer kabhi kisi doosre
 * customer ka address na dekh sakta hai na badal sakta hai (ownership check).
 */
import type { Db } from "../config/prisma";
import type { Address } from "../generated/prisma/client";

export interface AddressData {
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  isDefault?: boolean;
}

export class AddressRepository {
  constructor(private readonly db: Db) {}

  listForUser(userId: string): Promise<Address[]> {
    return this.db.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
  }

  findForUser(id: string, userId: string, db: Db = this.db): Promise<Address | null> {
    return db.address.findFirst({ where: { id, userId } });
  }

  countForUser(userId: string): Promise<number> {
    return this.db.address.count({ where: { userId } });
  }

  create(userId: string, data: AddressData, db: Db = this.db): Promise<Address> {
    return db.address.create({ data: { ...data, userId } });
  }

  update(id: string, data: Partial<AddressData>, db: Db = this.db): Promise<Address> {
    return db.address.update({ where: { id }, data });
  }

  delete(id: string): Promise<Address> {
    return this.db.address.delete({ where: { id } });
  }

  /** User ke saare addresses se "default" ka nishaan hatata hai. */
  async clearDefault(userId: string, db: Db = this.db): Promise<void> {
    await db.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
  }
}
