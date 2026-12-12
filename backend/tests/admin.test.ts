import { after, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { app, createBook, createCategory, placeCodOrder, prisma, resetDatabase, signedInAgent, stockOf } from "./helpers";

beforeEach(resetDatabase);
after(() => prisma.$disconnect());

describe("admin access control", () => {
  const adminEndpoints = [
    ["get", "/api/admin/dashboard"],
    ["get", "/api/admin/books"],
    ["post", "/api/admin/books"],
    ["get", "/api/admin/orders"],
    ["get", "/api/admin/customers"],
    ["get", "/api/admin/coupons"],
    ["get", "/api/admin/reviews"],
  ] as const;

  test("guests get 401 on every admin endpoint", async () => {
    for (const [method, url] of adminEndpoints) {
      const response = await request(app)[method](url);
      assert.equal(response.status, 401, `${method.toUpperCase()} ${url}`);
    }
  });

  test("customers get 403 on every admin endpoint", async () => {
    const { agent } = await signedInAgent();
    for (const [method, url] of adminEndpoints) {
      const response = await agent[method](url);
      assert.equal(response.status, 403, `${method.toUpperCase()} ${url}`);
    }
  });
});

describe("admin catalogue", () => {
  test("creates a book with opening stock and an audit movement", async () => {
    const { agent } = await signedInAgent("ADMIN");
    const category = await createCategory("Essays");

    const response = await agent
      .post("/api/admin/books")
      .send({
        categoryId: category.id,
        title: "A New Book",
        authorName: "New Author",
        mrp: 499,
        sellingPrice: 449,
        isbn13: "9780000000002",
        status: "ACTIVE",
        initialStock: 7,
      })
      .expect(201);

    const book = response.body.data;
    assert.equal(book.quantityOnHand, 7);
    assert.equal(book.discountPercent, 10);
    const movements = await agent.get(`/api/admin/inventory/${book.id}/movements`).expect(200);
    assert.equal(movements.body.data[0].movementType, "RECEIPT");
    assert.equal(movements.body.data[0].quantityChange, 7);
  });

  test("rejects a selling price above MRP", async () => {
    const { agent } = await signedInAgent("ADMIN");
    const category = await createCategory();
    await agent
      .post("/api/admin/books")
      .send({ categoryId: category.id, title: "X", authorName: "Y", mrp: 100, sellingPrice: 150 })
      .expect(400);
  });

  test("archiving hides a book from customers but keeps the row", async () => {
    const { agent } = await signedInAgent("ADMIN");
    const book = await createBook();
    await agent.delete(`/api/admin/books/${book.id}`).expect(200);

    await request(app).get(`/api/books/${book.id}`).expect(404);
    const row = await prisma.book.findUniqueOrThrow({ where: { id: book.id } });
    assert.equal(row.status, "ARCHIVED");
  });

  test("stock adjustments cannot dip below reserved copies", async () => {
    const customer = await signedInAgent();
    const admin = await signedInAgent("ADMIN");
    const book = await createBook({ stock: 3 });
    await placeCodOrder(customer.agent, customer.user.id, book.id, 2);

    const tooLow = await admin.agent
      .patch(`/api/admin/inventory/${book.id}`)
      .send({ movementType: "ADJUSTMENT", quantityChange: -2, note: "Damaged copies" })
      .expect(409);
    assert.equal(tooLow.body.error.code, "STOCK_BELOW_RESERVED");

    await admin.agent
      .patch(`/api/admin/inventory/${book.id}`)
      .send({ movementType: "ADJUSTMENT", quantityChange: -1, note: "Damaged copy" })
      .expect(200);
    assert.deepEqual(await stockOf(book.id), { onHand: 2, reserved: 2, available: 0 });

    await admin.agent.patch(`/api/admin/inventory/${book.id}`).send({ movementType: "ADJUSTMENT", quantityChange: -1 }).expect(400);
  });
});

describe("dashboard and reviews", () => {
  test("dashboard numbers come from real records", async () => {
    const customer = await signedInAgent();
    const admin = await signedInAgent("ADMIN");
    const book = await createBook({ stock: 2 });
    await createBook({ stock: 0 });
    await placeCodOrder(customer.agent, customer.user.id, book.id, 1);

    const response = await admin.agent.get("/api/admin/dashboard").expect(200);
    const dashboard = response.body.data;
    assert.equal(dashboard.totals.books, 2);
    assert.equal(dashboard.totals.customers, 1);
    assert.equal(dashboard.totals.orders, 1);
    assert.equal(dashboard.totals.sales, "0.00", "COD not yet collected");
    assert.equal(dashboard.ordersByStatus.PENDING, 1);
    assert.equal(dashboard.stock.outOfStock, 1);
    assert.equal(dashboard.stock.lowStock, 1);
  });

  test("reviews stay hidden until approved and show verified purchase", async () => {
    const customer = await signedInAgent();
    const admin = await signedInAgent("ADMIN");
    const book = await createBook();

    const order = (await placeCodOrder(customer.agent, customer.user.id, book.id)).body.data;
    for (const status of ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"]) {
      await admin.agent.patch(`/api/admin/orders/${order.id}/status`).send({ status }).expect(200);
    }

    const review = await customer.agent.post(`/api/books/${book.id}/reviews`).send({ rating: 5, reviewText: "Loved it." }).expect(201);
    assert.equal(review.body.data.status, "PENDING");

    const hidden = await request(app).get(`/api/books/${book.id}/reviews`).expect(200);
    assert.equal(hidden.body.data.length, 0);

    await admin.agent.patch(`/api/admin/reviews/${review.body.data.id}`).send({ status: "APPROVED" }).expect(200);
    const visible = await request(app).get(`/api/books/${book.id}/reviews`).expect(200);
    assert.equal(visible.body.data.length, 1);
    assert.equal(visible.body.data[0].verifiedPurchase, true);
    assert.equal(visible.body.data[0].reviewerName, "Test R.");

    const detail = await request(app).get(`/api/books/${book.id}`).expect(200);
    assert.deepEqual(detail.body.data.rating, { average: 5, count: 1 });

    await customer.agent.post(`/api/books/${book.id}/reviews`).send({ rating: 9 }).expect(400);
  });
});
