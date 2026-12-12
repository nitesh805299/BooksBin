/**
 * Seed script — khaali database mein development ka shuruaati data daalta hai.
 *
 * Chalane ke liye:  npx prisma db seed
 *
 * Kya-kya banta hai:
 *   1. 12 categories
 *   2. Books (prisma/seed-data/catalogue.json se) + har book ki 5 copies ka demo stock
 *   3. Ek Admin aur ek demo Customer account (email/password backend/.env ke SEED_* variables se)
 *   4. Do demo coupons
 *   5. Kuch demo DELIVERED orders, taaki "Bestsellers" aur Admin dashboard khaali na dikhein
 *
 * Script "idempotent" hai: dobara chalane par duplicate data nahi banta.
 *
 * ⚠ Yeh sab DEMO data hai. 5 copies/book ek assumption hai, asli stock nahi. Prices bhi demo hain.
 */
import { createHash, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "../src/config/prisma";
import { Prisma } from "../src/generated/prisma/client";
import { generateOrderNumber } from "../src/utils/identifiers";
import { hashPassword } from "../src/utils/password";

const DEMO_COPIES_PER_TITLE = 5;
const REORDER_LEVEL = 2;

interface CatalogueFile {
  categories: { name: string; slug: string; description: string; displayOrder: number }[];
  books: {
    categorySlug: string;
    workKey: string;
    title: string;
    subtitle: string | null;
    authorName: string;
    publisher: string | null;
    isbn10: string | null;
    isbn13: string | null;
    language: string;
    description: string | null;
    coverImageUrl: string;
    mrp: number;
    sellingPrice: number;
    popularity: number;
  }[];
}

function loadCatalogue(): CatalogueFile {
  const file = path.join(__dirname, "seed-data", "catalogue.json");
  if (!existsSync(file)) {
    throw new Error("prisma/seed-data/catalogue.json not found. Run `npm run catalogue:build` first.");
  }
  return JSON.parse(readFileSync(file, "utf8")) as CatalogueFile;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set in backend/.env`);
  return value;
}

/** Book ke naam se 0..max-1 ke beech ek fixed number — "random jaisa", par har baar same. */
function stableNumber(key: string, max: number): number {
  return createHash("sha256").update(key).digest().readUInt32BE(0) % max;
}

async function seedCategories(catalogue: CatalogueFile): Promise<Map<string, string>> {
  const idBySlug = new Map<string, string>();
  for (const { name, slug, description, displayOrder } of catalogue.categories) {
    const row = await prisma.category.upsert({
      where: { slug },
      update: { name, description, displayOrder },
      create: { name, slug, description, displayOrder },
    });
    idBySlug.set(slug, row.id);
  }
  console.log(`Categories: ${idBySlug.size}`);
  return idBySlug;
}

async function seedBooks(catalogue: CatalogueFile, categoryIds: Map<string, string>): Promise<void> {
  const existing = await prisma.book.findMany({ select: { title: true, authorName: true } });
  const have = new Set(existing.map((book) => `${book.title}|${book.authorName}`));

  const now = Date.now();
  const DAY = 24 * 60 * 60 * 1000;
  const books: Prisma.BookCreateManyInput[] = [];

  for (const book of catalogue.books) {
    const categoryId = categoryIds.get(book.categorySlug);
    if (!categoryId || have.has(`${book.title}|${book.authorName}`)) continue;
    books.push({
      id: randomUUID(),
      categoryId,
      title: book.title,
      subtitle: book.subtitle,
      authorName: book.authorName,
      publisher: book.publisher,
      isbn10: book.isbn10,
      isbn13: book.isbn13,
      language: book.language,
      description: book.description,
      coverImageUrl: book.coverImageUrl,
      mrp: book.mrp,
      sellingPrice: book.sellingPrice,
      status: "ACTIVE",
      source: "OPEN_LIBRARY",
      // Catalogue mein "kab aayi" ko pichhle 120 dinon mein phaila dete hain, taaki New Arrivals mein har category ki books dikhein.
      createdAt: new Date(now - stableNumber(book.workKey, 120 * 24) * (DAY / 24)),
    });
  }

  if (books.length === 0) {
    console.log("Books: nothing new to add");
    return;
  }

  // Teeno inserts ek transaction mein: book + uska stock record + stock ka audit record.
  await prisma.$transaction([
    prisma.book.createMany({ data: books }),
    prisma.inventory.createMany({
      data: books.map((book) => ({
        bookId: book.id as string,
        quantityOnHand: DEMO_COPIES_PER_TITLE,
        reorderLevel: REORDER_LEVEL,
      })),
    }),
    prisma.inventoryMovement.createMany({
      data: books.map((book) => ({
        bookId: book.id as string,
        movementType: "RECEIPT" as const,
        quantityChange: DEMO_COPIES_PER_TITLE,
        referenceType: "SEED",
        note: "Opening demo stock (assumed, not verified physical stock)",
      })),
    }),
  ]);
  console.log(`Books: added ${books.length} (each with ${DEMO_COPIES_PER_TITLE} demo copies)`);
}

async function seedUsers() {
  const adminEmail = requireEnv("SEED_ADMIN_EMAIL").toLowerCase();
  const customerEmail = requireEnv("SEED_CUSTOMER_EMAIL").toLowerCase();

  // Pehle se bane account ka password seed dobara chalane par nahi badalta.
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: "ADMIN" },
    create: {
      fullName: "Store Owner",
      email: adminEmail,
      passwordHash: await hashPassword(requireEnv("SEED_ADMIN_PASSWORD")),
      role: "ADMIN",
      isEmailVerified: true,
    },
  });

  const customer = await prisma.user.upsert({
    where: { email: customerEmail },
    update: {},
    create: {
      fullName: "Demo Reader",
      email: customerEmail,
      phone: "9876543210",
      passwordHash: await hashPassword(requireEnv("SEED_CUSTOMER_PASSWORD")),
      role: "CUSTOMER",
      isEmailVerified: true,
    },
  });

  console.log(`Users: admin ${admin.email}, demo customer ${customer.email} (passwords are in backend/.env)`);
  return { admin, customer };
}

async function seedCoupons(): Promise<void> {
  const startsAt = new Date();
  const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

  await prisma.coupon.upsert({
    where: { code: "WELCOME10" },
    update: {},
    create: {
      code: "WELCOME10",
      discountType: "PERCENTAGE",
      discountValue: 10,
      minimumOrderAmount: 399,
      maxDiscountAmount: 150,
      startsAt,
      expiresAt,
    },
  });
  await prisma.coupon.upsert({
    where: { code: "SHELF100" },
    update: {},
    create: {
      code: "SHELF100",
      discountType: "FIXED",
      discountValue: 100,
      minimumOrderAmount: 999,
      startsAt,
      expiresAt,
    },
  });
  console.log("Coupons: WELCOME10, SHELF100");
}

/**
 * Demo DELIVERED orders. Sabse popular books ko zyada orders milte hain, isliye
 * "Bestsellers" (sort=popularity) ka kuch matlab banta hai.
 */
async function seedDemoOrders(catalogue: CatalogueFile, customerId: string, adminId: string): Promise<void> {
  if ((await prisma.order.count()) > 0) {
    console.log("Demo orders: skipped (orders already exist)");
    return;
  }

  const popular = [...catalogue.books].sort((a, b) => b.popularity - a.popularity).slice(0, 24);
  const rows = await prisma.book.findMany({
    where: { OR: popular.map((book) => ({ title: book.title, authorName: book.authorName })) },
  });
  const byKey = new Map(rows.map((row) => [`${row.title}|${row.authorName}`, row]));

  // Rank 1-6 ki books 4 orders mein, 7-12 ki 3 mein, 13-18 ki 2 mein, 19-24 ki 1 mein.
  const picks: typeof rows = [];
  for (let round = 0; round < 4; round += 1) {
    popular.forEach((book, index) => {
      const row = byKey.get(`${book.title}|${book.authorName}`);
      if (row && 4 - Math.floor(index / 6) > round) picks.push(row);
    });
  }

  const address = await prisma.address.create({
    data: {
      userId: customerId,
      recipientName: "Demo Reader",
      phone: "9876543210",
      addressLine1: "12 Church Street",
      addressLine2: "Near MG Road Metro",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560001",
      isDefault: true,
    },
  });
  const shippingAddress = {
    addressLine1: address.addressLine1,
    addressLine2: address.addressLine2,
    city: address.city,
    state: address.state,
    postalCode: address.postalCode,
    country: address.country,
  };

  const flatFee = Number(process.env["SHIPPING_FLAT_FEE"] ?? 49);
  const freeAbove = Number(process.env["FREE_SHIPPING_THRESHOLD"] ?? 499);
  const DAY = 24 * 60 * 60 * 1000;
  let orderCount = 0;

  for (let start = 0; start < picks.length; start += 3) {
    // Ek order mein ek book ek hi baar.
    const items = [...new Map(picks.slice(start, start + 3).map((book) => [book.id, book])).values()];
    if (items.length === 0) continue;

    const placedAt = new Date(Date.now() - (60 - orderCount * 2.5) * DAY);
    const subtotal = items.reduce((sum, book) => sum.plus(book.sellingPrice), new Prisma.Decimal(0));
    const shippingAmount = new Prisma.Decimal(subtotal.gte(freeAbove) ? 0 : flatFee);
    const totalAmount = subtotal.plus(shippingAmount);

    await prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          orderNumber: generateOrderNumber(placedAt),
          userId: customerId,
          addressId: address.id,
          shippingRecipient: address.recipientName,
          shippingPhone: address.phone,
          shippingAddress,
          subtotal,
          shippingAmount,
          totalAmount,
          paymentMethod: "COD",
          orderStatus: "DELIVERED",
          placedAt,
          createdAt: placedAt,
          items: {
            create: items.map((book) => ({
              bookId: book.id,
              bookTitleSnapshot: book.title,
              isbnSnapshot: book.isbn13 ?? book.isbn10,
              quantity: 1,
              unitPrice: book.sellingPrice,
              lineTotal: book.sellingPrice,
            })),
          },
          statusHistory: {
            create: [
              { oldStatus: null, newStatus: "PENDING", note: "Demo order (seed)", createdAt: placedAt },
              { oldStatus: "PENDING", newStatus: "DELIVERED", note: "Demo order (seed)", changedBy: adminId, createdAt: new Date(placedAt.getTime() + 4 * DAY) },
            ],
          },
          payments: {
            create: {
              paymentMethod: "COD",
              amount: totalAmount,
              status: "SUCCESS",
              paidAt: new Date(placedAt.getTime() + 4 * DAY),
              gatewayResponseRef: "seed_demo_order",
            },
          },
        },
      });

      // Stock ka hisaab barabar rakho: bechi gayi copy ke liye ek extra RECEIPT aur ek SALE,
      // taaki shelf par phir bhi 5 copies rahein aur movements ka jod stock se match kare.
      await tx.inventoryMovement.createMany({
        data: items.flatMap((book) => [
          { bookId: book.id, movementType: "RECEIPT" as const, quantityChange: 1, referenceType: "SEED", note: "Demo stock for seeded order", createdAt: placedAt },
          { bookId: book.id, movementType: "SALE" as const, quantityChange: -1, referenceType: "ORDER", referenceId: order.id, note: `Order ${order.orderNumber}`, createdAt: placedAt },
        ]),
      });
    });
    orderCount += 1;
  }

  console.log(`Demo orders: ${orderCount} delivered COD orders for the demo customer`);
}

async function main() {
  const catalogue = loadCatalogue();
  const categoryIds = await seedCategories(catalogue);
  await seedBooks(catalogue, categoryIds);
  const { admin, customer } = await seedUsers();
  await seedCoupons();
  await seedDemoOrders(catalogue, customer.id, admin.id);

  const [books, stock] = await Promise.all([
    prisma.book.count(),
    prisma.inventory.aggregate({ _sum: { quantityOnHand: true } }),
  ]);
  console.log(`\nDone. ${books} books, ${stock._sum.quantityOnHand ?? 0} demo copies in stock.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
