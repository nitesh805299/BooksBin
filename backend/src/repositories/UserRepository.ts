/**
 * UserRepository — `users` table ke saare database operations.
 *
 * Repository ka kaam sirf data lana aur save karna hai. Koi business rule
 * (jaise "email duplicate nahi hona chahiye") yahan nahi — woh AuthService mein hai.
 */
import type { Db } from "../config/prisma";
import type { AccountStatus, Prisma, User } from "../generated/prisma/client";

export interface CreateUserData {
  fullName: string;
  email: string;
  phone?: string | null;
  passwordHash: string | null;
  role?: "CUSTOMER" | "ADMIN";
}

export class UserRepository {
  constructor(private readonly db: Db) {}

  findById(id: string): Promise<User | null> {
    return this.db.user.findUnique({ where: { id } });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.db.user.findUnique({ where: { email } });
  }

  create(data: CreateUserData): Promise<User> {
    return this.db.user.create({ data });
  }

  updateProfile(id: string, data: { fullName?: string; phone?: string | null }): Promise<User> {
    return this.db.user.update({ where: { id }, data });
  }

  updatePasswordHash(id: string, passwordHash: string): Promise<User> {
    return this.db.user.update({ where: { id }, data: { passwordHash } });
  }

  updateStatus(id: string, accountStatus: AccountStatus): Promise<User> {
    return this.db.user.update({ where: { id }, data: { accountStatus } });
  }

  countCustomers(): Promise<number> {
    return this.db.user.count({ where: { role: "CUSTOMER" } });
  }

  /** Admin ke liye customers ki list, har customer ke orders ki ginti ke saath. */
  async listCustomers(options: { search?: string; page: number; limit: number }) {
    const where: Prisma.UserWhereInput = {
      role: "CUSTOMER",
      ...(options.search
        ? {
            OR: [
              { fullName: { contains: options.search, mode: "insensitive" } },
              { email: { contains: options.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.db.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (options.page - 1) * options.limit,
        take: options.limit,
        include: { _count: { select: { orders: true } } },
      }),
      this.db.user.count({ where }),
    ]);

    return { items, total };
  }
}
