/**
 * Tests ke shared helpers: app banana, database saaf karna, aur test data (users, books) banana.
 */
import "./env";
import request from "supertest";
import { createApp } from "../src/app";
import { prisma } from "../src/config/prisma";
import { createContainer } from "../src/container";
import { hashPassword } from "../src/utils/password";

export const container = createContainer();
export const app = createApp(container);
export { prisma };

export const PASSWORD = "Reading123";

/** Har test se pehle saari tables khaali. TRUNCATE ... CASCADE foreign keys ko bhi sambhal leta hai. */
export async function resetDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      order_status_history, payments, order_items, orders, reviews, coupons,
      wishlist_items, wishlists, cart_items, carts,
      inventory_movements, inventory, books, categories,
      addresses, oauth_accounts, users
    RESTART IDENTITY CASCADE`);
  container.services.notificationService.outbox.length = 0;
}

let counter = 0;
const unique = () => `${Date.now().toString(36)}${(counter += 1)}`;

export async function createUser(role: "CUSTOMER" | "ADMIN" = "CUSTOMER") {
  return prisma.user.create({
    data: {
      fullName: role === "ADMIN" ? "Test Admin" : "Test Reader",
      email: `${role.toLowerCase()}-${unique()}@example.test`,
      passwordHash: await hashPassword(PASSWORD),
      role,
    },
  });
}

/**
 * Ek "agent" = ek browser jaisa client jo cookies yaad rakhta hai.
 * Login ke baad isi agent se ki gayi har request signed-in hoti hai.
 */
export async function signedInAgent(role: "CUSTOMER" | "ADMIN" = "CUSTOMER") {
  const user = await createUser(role);
  const agent = request.agent(app);
  const response = await agent.post("/api/auth/login").send({ email: user.email, password: PASSWORD });
  if (response.status !== 200) throw new Error(`Test login failed: ${response.status}`);
  return { agent, user };
}

export async function createCategory(name = `Category ${unique()}`) {
  return prisma.category.create({ data: { name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-") } });
}

export async function createBook(
  options: {
    categoryId?: string;
    title?: string;
    authorName?: string;
    sellingPrice?: number;
    mrp?: number;
    stock?: number;
    status?: "DRAFT" | "ACTIVE" | "ARCHIVED";
  } = {},
) {
  const categoryId = options.categoryId ?? (await createCategory()).id;
  const sellingPrice = options.sellingPrice ?? 300;
  return prisma.book.create({
    data: {
      categoryId,
      title: options.title ?? `Book ${unique()}`,
      authorName: options.authorName ?? "Test Author",
      mrp: options.mrp ?? sellingPrice,
      sellingPrice,
      status: options.status ?? "ACTIVE",
      inventory: { create: { quantityOnHand: options.stock ?? 5, reorderLevel: 2 } },
    },
    include: { inventory: true },
  });
}

export async function createAddress(userId: string) {
  return prisma.address.create({
    data: {
      userId,
      recipientName: "Test Reader",
      phone: "9876543210",
      addressLine1: "221B Baker Street",
      city: "Pune",
      state: "Maharashtra",
      postalCode: "411001",
      isDefault: true,
    },
  });
}

export async function stockOf(bookId: string) {
  const inventory = await prisma.inventory.findUniqueOrThrow({ where: { bookId } });
  return {
    onHand: inventory.quantityOnHand,
    reserved: inventory.quantityReserved,
    available: inventory.quantityOnHand - inventory.quantityReserved,
  };
}

/** Customer ke cart mein book daal kar COD order place karta hai. */
export async function placeCodOrder(
  agent: Awaited<ReturnType<typeof signedInAgent>>["agent"],
  userId: string,
  bookId: string,
  quantity = 1,
) {
  const address = await createAddress(userId);
  await agent.post("/api/cart/items").send({ bookId, quantity }).expect(201);
  const response = await agent.post("/api/orders").send({ addressId: address.id, paymentMethod: "COD" });
  return response;
}
