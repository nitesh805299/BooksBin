/**
 * Prisma client — poori application mein database se baat karne ka ek hi connection point.
 *
 * Sirf repositories is client ko use karti hain (Tier 3: Data Access Layer).
 * Controllers aur routes ise kabhi import nahi karte.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "../generated/prisma/client";
import { env } from "./env";

// Adapter = Prisma aur PostgreSQL driver ("pg") ke beech ka pul.
const adapter = new PrismaPg({ connectionString: env.databaseUrl });

export const prisma = new PrismaClient({ adapter });

/**
 * `Db` ka matlab: ya to normal client, ya ek chalti hui transaction ka client.
 * Repository methods isi type ko lete hain, isliye wahi method transaction ke
 * andar aur bahar dono jagah kaam karta hai.
 */
export type Db = PrismaClient | Prisma.TransactionClient;

/**
 * Transaction = "ya to saare steps honge, ya ek bhi nahi".
 * Agar `work` ke andar koi error aata hai to PostgreSQL saare changes
 * rollback kar deta hai (jaise order bana hi nahi).
 */
export type TransactionRunner = <T>(work: (tx: Prisma.TransactionClient) => Promise<T>) => Promise<T>;

export const runInTransaction: TransactionRunner = (work) =>
  prisma.$transaction(work, { maxWait: 5_000, timeout: 15_000 });
