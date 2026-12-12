import { after, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { app, createBook, createCategory, prisma, resetDatabase, signedInAgent } from "./helpers";

beforeEach(resetDatabase);
after(() => prisma.$disconnect());

describe("catalogue", () => {
  test("lists only ACTIVE books, with search, price filter and sort", async () => {
    const fiction = await createCategory("Fiction");
    const poetry = await createCategory("Poetry");
    await createBook({ categoryId: fiction.id, title: "The Quiet River", authorName: "Meera Rao", sellingPrice: 250 });
    await createBook({ categoryId: fiction.id, title: "Loud Mountains", authorName: "Arjun Sen", sellingPrice: 450 });
    await createBook({ categoryId: poetry.id, title: "River Songs", authorName: "Kavi Das", sellingPrice: 199 });
    await createBook({ categoryId: fiction.id, title: "Unpublished River", status: "DRAFT" });

    const all = await request(app).get("/api/books").expect(200);
    assert.equal(all.body.meta.total, 3, "draft book hidden");

    const search = await request(app).get("/api/books?search=river").expect(200);
    assert.deepEqual(search.body.data.map((book: { title: string }) => book.title).sort(), ["River Songs", "The Quiet River"]);

    const byAuthor = await request(app).get("/api/books?search=arjun").expect(200);
    assert.equal(byAuthor.body.data[0].title, "Loud Mountains");

    const inCategory = await request(app).get("/api/books?category=poetry").expect(200);
    assert.equal(inCategory.body.meta.total, 1);

    const priced = await request(app).get("/api/books?minPrice=200&maxPrice=300").expect(200);
    assert.equal(priced.body.data.length, 1);
    assert.equal(priced.body.data[0].sellingPrice, "250.00");

    const sorted = await request(app).get("/api/books?sort=price_desc").expect(200);
    assert.deepEqual(
      sorted.body.data.map((book: { sellingPrice: string }) => book.sellingPrice),
      ["450.00", "250.00", "199.00"],
    );
  });

  test("shows stock state and filters to in-stock books", async () => {
    await createBook({ title: "Plenty", stock: 5 });
    await createBook({ title: "Gone", stock: 0 });

    const all = await request(app).get("/api/books?sort=title").expect(200);
    const gone = all.body.data.find((book: { title: string }) => book.title === "Gone");
    assert.equal(gone.inStock, false);
    assert.equal(gone.availableStock, 0);

    const inStock = await request(app).get("/api/books?inStock=true").expect(200);
    assert.deepEqual(inStock.body.data.map((book: { title: string }) => book.title), ["Plenty"]);
  });

  test("book detail 404s for drafts and bad ids", async () => {
    const draft = await createBook({ status: "DRAFT" });
    await request(app).get(`/api/books/${draft.id}`).expect(404);
    const invalid = await request(app).get("/api/books/not-a-uuid").expect(400);
    assert.equal(invalid.body.error.code, "VALIDATION_ERROR");
  });

  test("rejects an inverted price range", async () => {
    await request(app).get("/api/books?minPrice=500&maxPrice=100").expect(400);
  });
});

describe("cart", () => {
  test("requires sign-in", async () => {
    await request(app).get("/api/cart").expect(401);
  });

  test("adds, merges, updates and removes items using database prices", async () => {
    const { agent } = await signedInAgent();
    const book = await createBook({ sellingPrice: 320, stock: 5 });

    await agent.post("/api/cart/items").send({ bookId: book.id, quantity: 1, price: 1 }).expect(201);
    const merged = await agent.post("/api/cart/items").send({ bookId: book.id, quantity: 2 }).expect(201);

    assert.equal(merged.body.data.items.length, 1, "same book merges into one line");
    assert.equal(merged.body.data.items[0].quantity, 3);
    assert.equal(merged.body.data.subtotal, "960.00", "client-sent price is ignored");

    const itemId = merged.body.data.items[0].id;
    const updated = await agent.patch(`/api/cart/items/${itemId}`).send({ quantity: 1 }).expect(200);
    assert.equal(updated.body.data.subtotal, "320.00");

    const removed = await agent.delete(`/api/cart/items/${itemId}`).expect(200);
    assert.equal(removed.body.data.items.length, 0);
  });

  test("cannot add more copies than are available", async () => {
    const { agent } = await signedInAgent();
    const book = await createBook({ stock: 2 });

    const tooMany = await agent.post("/api/cart/items").send({ bookId: book.id, quantity: 3 }).expect(409);
    assert.equal(tooMany.body.error.code, "INSUFFICIENT_STOCK");

    const soldOut = await createBook({ stock: 0 });
    const outOfStock = await agent.post("/api/cart/items").send({ bookId: soldOut.id }).expect(409);
    assert.equal(outOfStock.body.error.code, "OUT_OF_STOCK");
  });

  test("rejects zero, negative and fractional quantities", async () => {
    const { agent } = await signedInAgent();
    const book = await createBook();
    await agent.post("/api/cart/items").send({ bookId: book.id, quantity: 0 }).expect(400);
    await agent.post("/api/cart/items").send({ bookId: book.id, quantity: -2 }).expect(400);
    await agent.post("/api/cart/items").send({ bookId: book.id, quantity: 1.5 }).expect(400);
  });

  test("one customer cannot touch another customer's cart item", async () => {
    const alice = await signedInAgent();
    const bob = await signedInAgent();
    const book = await createBook();

    const cart = await alice.agent.post("/api/cart/items").send({ bookId: book.id }).expect(201);
    const aliceItemId = cart.body.data.items[0].id;

    await bob.agent.patch(`/api/cart/items/${aliceItemId}`).send({ quantity: 2 }).expect(404);
    await bob.agent.delete(`/api/cart/items/${aliceItemId}`).expect(404);

    const aliceCart = await alice.agent.get("/api/cart").expect(200);
    assert.equal(aliceCart.body.data.items[0].quantity, 1);
  });
});

describe("wishlist", () => {
  test("saves without duplicates and moves a book to the cart", async () => {
    const { agent } = await signedInAgent();
    const book = await createBook();

    await agent.post("/api/wishlist/items").send({ bookId: book.id }).expect(201);
    const twice = await agent.post("/api/wishlist/items").send({ bookId: book.id }).expect(201);
    assert.equal(twice.body.data.items.length, 1);

    const moved = await agent.post(`/api/wishlist/items/${book.id}/move-to-cart`).expect(200);
    assert.equal(moved.body.data.wishlist.items.length, 0);
    assert.equal(moved.body.data.cart.items[0].book.id, book.id);
  });
});
