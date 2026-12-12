import { after, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { container, createAddress, createBook, placeCodOrder, prisma, resetDatabase, signedInAgent, stockOf } from "./helpers";

beforeEach(resetDatabase);
after(() => prisma.$disconnect());

describe("checkout", () => {
  test("COD order: totals from the server, snapshot saved, stock reserved, cart emptied", async () => {
    const { agent, user } = await signedInAgent();
    const book = await createBook({ title: "Original Title", sellingPrice: 200, stock: 5 });

    const response = await placeCodOrder(agent, user.id, book.id, 2);
    assert.equal(response.status, 201, JSON.stringify(response.body));
    const order = response.body.data;

    assert.match(order.orderNumber, /^BB-\d{6}-[A-Z2-9]{8}$/);
    assert.equal(order.status, "PENDING");
    assert.equal(order.paymentMethod, "COD");
    assert.equal(order.paymentStatus, "PENDING");
    assert.equal(order.subtotal, "400.00");
    assert.equal(order.shippingAmount, "49.00", "below ₹499 pays the flat fee");
    assert.equal(order.totalAmount, "449.00");

    assert.deepEqual(await stockOf(book.id), { onHand: 5, reserved: 2, available: 3 });

    const cart = await agent.get("/api/cart").expect(200);
    assert.equal(cart.body.data.items.length, 0);

    // Catalogue badla — purana order nahi badalna chahiye.
    await prisma.book.update({ where: { id: book.id }, data: { title: "Renamed Title", sellingPrice: 999, mrp: 999 } });
    const fetched = await agent.get(`/api/orders/${order.id}`).expect(200);
    assert.equal(fetched.body.data.items[0].title, "Original Title");
    assert.equal(fetched.body.data.items[0].unitPrice, "200.00");
  });

  test("ignores any price or total the client sends", async () => {
    const { agent, user } = await signedInAgent();
    const book = await createBook({ sellingPrice: 600 });
    const address = await createAddress(user.id);
    await agent.post("/api/cart/items").send({ bookId: book.id }).expect(201);

    const response = await agent
      .post("/api/orders")
      .send({ addressId: address.id, paymentMethod: "COD", totalAmount: "1.00", subtotal: "1.00" })
      .expect(201);
    assert.equal(response.body.data.totalAmount, "600.00", "free shipping above ₹499, no client total");
  });

  test("applies a valid coupon and rejects an expired one", async () => {
    const { agent, user } = await signedInAgent();
    const book = await createBook({ sellingPrice: 500 });
    const address = await createAddress(user.id);
    const now = Date.now();
    await prisma.coupon.createMany({
      data: [
        { code: "TEN", discountType: "PERCENTAGE", discountValue: 10, minimumOrderAmount: 0, startsAt: new Date(now - 1000), expiresAt: new Date(now + 86_400_000) },
        { code: "OLD", discountType: "FIXED", discountValue: 50, minimumOrderAmount: 0, startsAt: new Date(now - 2 * 86_400_000), expiresAt: new Date(now - 86_400_000) },
      ],
    });
    await agent.post("/api/cart/items").send({ bookId: book.id }).expect(201);

    const expired = await agent.post("/api/orders/preview").send({ couponCode: "old" }).expect(200);
    assert.equal(expired.body.data.couponError, "This coupon has expired.");
    await agent.post("/api/orders").send({ addressId: address.id, paymentMethod: "COD", couponCode: "OLD" }).expect(400);

    const order = await agent.post("/api/orders").send({ addressId: address.id, paymentMethod: "COD", couponCode: "ten" }).expect(201);
    assert.equal(order.body.data.discountAmount, "50.00");
    // 500 - 50 = 450 is below the ₹499 free-shipping line, so shipping applies.
    assert.equal(order.body.data.totalAmount, "499.00");
  });

  test("cannot order with someone else's address", async () => {
    const alice = await signedInAgent();
    const bob = await signedInAgent();
    const book = await createBook();
    const bobsAddress = await createAddress(bob.user.id);

    await alice.agent.post("/api/cart/items").send({ bookId: book.id }).expect(201);
    await alice.agent.post("/api/orders").send({ addressId: bobsAddress.id, paymentMethod: "COD" }).expect(404);
  });

  test("customers cannot read each other's orders", async () => {
    const alice = await signedInAgent();
    const bob = await signedInAgent();
    const book = await createBook();
    const order = await placeCodOrder(alice.agent, alice.user.id, book.id);

    await bob.agent.get(`/api/orders/${order.body.data.id}`).expect(404);
    const bobsList = await bob.agent.get("/api/orders").expect(200);
    assert.equal(bobsList.body.data.length, 0);
  });
});

describe("overselling", () => {
  test("two customers racing for the last copy: exactly one wins", async () => {
    const book = await createBook({ stock: 1 });
    const buyers = await Promise.all([signedInAgent(), signedInAgent()]);

    // Dono ka cart pehle bhar do (dono ko 1 copy available dikhti hai)...
    const prepared = await Promise.all(
      buyers.map(async ({ agent, user }) => {
        const address = await createAddress(user.id);
        await agent.post("/api/cart/items").send({ bookId: book.id }).expect(201);
        return { agent, addressId: address.id };
      }),
    );

    // ...phir ek hi pal mein dono order place karte hain.
    const results = await Promise.all(
      prepared.map(({ agent, addressId }) => agent.post("/api/orders").send({ addressId, paymentMethod: "COD" })),
    );

    const statuses = results.map((result) => result.status).sort();
    assert.deepEqual(statuses, [201, 409]);
    assert.equal(results.find((result) => result.status === 409)?.body.error.code, "INSUFFICIENT_STOCK");
    assert.deepEqual(await stockOf(book.id), { onHand: 1, reserved: 1, available: 0 });
    assert.equal(await prisma.order.count(), 1);
  });

  test("double-clicking Place Order creates one order", async () => {
    const { agent, user } = await signedInAgent();
    const book = await createBook({ stock: 5 });
    const address = await createAddress(user.id);
    await agent.post("/api/cart/items").send({ bookId: book.id }).expect(201);

    const results = await Promise.all([
      agent.post("/api/orders").send({ addressId: address.id, paymentMethod: "COD" }),
      agent.post("/api/orders").send({ addressId: address.id, paymentMethod: "COD" }),
    ]);
    assert.deepEqual(results.map((result) => result.status).sort(), [201, 400]);
    assert.equal(await prisma.order.count(), 1);
    assert.equal((await stockOf(book.id)).reserved, 1);
  });

  test("a failed checkout rolls back every step", async () => {
    const { agent, user } = await signedInAgent();
    const plenty = await createBook({ stock: 5 });
    const scarce = await createBook({ stock: 1 });
    const address = await createAddress(user.id);
    await agent.post("/api/cart/items").send({ bookId: plenty.id, quantity: 2 }).expect(201);
    await agent.post("/api/cart/items").send({ bookId: scarce.id }).expect(201);

    // Kisi aur ne scarce book ki aakhri copy le li.
    await prisma.inventory.update({ where: { bookId: scarce.id }, data: { quantityReserved: 1 } });

    await agent.post("/api/orders").send({ addressId: address.id, paymentMethod: "COD" }).expect(409);

    assert.equal((await stockOf(plenty.id)).reserved, 0, "reservation of the first book was rolled back");
    assert.equal(await prisma.order.count(), 0);
    const cart = await agent.get("/api/cart").expect(200);
    assert.equal(cart.body.data.items.length, 2, "cart untouched");
  });
});

describe("order lifecycle and stock", () => {
  test("COD: confirm sells stock, deliver marks paid, movements recorded", async () => {
    const customer = await signedInAgent();
    const admin = await signedInAgent("ADMIN");
    const book = await createBook({ stock: 5 });
    const order = (await placeCodOrder(customer.agent, customer.user.id, book.id, 2)).body.data;

    await admin.agent.patch(`/api/admin/orders/${order.id}/status`).send({ status: "CONFIRMED" }).expect(200);
    assert.deepEqual(await stockOf(book.id), { onHand: 3, reserved: 0, available: 3 });

    for (const status of ["PROCESSING", "SHIPPED", "DELIVERED"]) {
      await admin.agent.patch(`/api/admin/orders/${order.id}/status`).send({ status }).expect(200);
    }

    const delivered = await customer.agent.get(`/api/orders/${order.id}`).expect(200);
    assert.equal(delivered.body.data.status, "DELIVERED");
    assert.equal(delivered.body.data.paymentStatus, "SUCCESS", "COD is paid on delivery");
    assert.equal(delivered.body.data.statusHistory.length, 5);

    const sales = await prisma.inventoryMovement.findMany({ where: { bookId: book.id, movementType: "SALE" } });
    assert.equal(sales.length, 1);
    assert.equal(sales[0]?.quantityChange, -2);
  });

  test("invalid transitions are refused", async () => {
    const customer = await signedInAgent();
    const admin = await signedInAgent("ADMIN");
    const book = await createBook();
    const order = (await placeCodOrder(customer.agent, customer.user.id, book.id)).body.data;

    const response = await admin.agent.patch(`/api/admin/orders/${order.id}/status`).send({ status: "DELIVERED" }).expect(409);
    assert.equal(response.body.error.code, "INVALID_STATUS_TRANSITION");
  });

  test("customer cancel before confirmation releases the reservation", async () => {
    const { agent, user } = await signedInAgent();
    const book = await createBook({ stock: 3 });
    const order = (await placeCodOrder(agent, user.id, book.id, 2)).body.data;
    assert.equal((await stockOf(book.id)).available, 1);

    const cancelled = await agent.post(`/api/orders/${order.id}/cancel`).expect(200);
    assert.equal(cancelled.body.data.status, "CANCELLED");
    assert.equal(cancelled.body.data.paymentStatus, "FAILED");
    assert.deepEqual(await stockOf(book.id), { onHand: 3, reserved: 0, available: 3 });

    await agent.post(`/api/orders/${order.id}/cancel`).expect(409);
  });

  test("admin cancel after confirmation puts copies back on the shelf", async () => {
    const customer = await signedInAgent();
    const admin = await signedInAgent("ADMIN");
    const book = await createBook({ stock: 4 });
    const order = (await placeCodOrder(customer.agent, customer.user.id, book.id, 1)).body.data;

    await admin.agent.patch(`/api/admin/orders/${order.id}/status`).send({ status: "CONFIRMED" }).expect(200);
    assert.equal((await stockOf(book.id)).onHand, 3);
    await admin.agent.patch(`/api/admin/orders/${order.id}/status`).send({ status: "CANCELLED" }).expect(200);
    assert.deepEqual(await stockOf(book.id), { onHand: 4, reserved: 0, available: 4 });
  });
});

describe("online payment", () => {
  async function placeOnlineOrder() {
    const customer = await signedInAgent();
    const book = await createBook({ sellingPrice: 300, stock: 3 });
    const address = await createAddress(customer.user.id);
    await customer.agent.post("/api/cart/items").send({ bookId: book.id }).expect(201);
    const order = await customer.agent.post("/api/orders").send({ addressId: address.id, paymentMethod: "ONLINE" }).expect(201);
    return { ...customer, book, order: order.body.data };
  }

  test("order is not paid until a verified webhook arrives", async () => {
    const { agent, book, order } = await placeOnlineOrder();
    assert.equal(order.paymentStatus, "INITIATED");
    assert.equal(order.canPay, true);

    const session = await agent.post("/api/payments/create").send({ orderId: order.id }).expect(201);
    assert.equal(session.body.data.amount, "349.00");

    await agent.post("/api/payments/demo/simulate").send({ orderId: order.id, outcome: "success" }).expect(200);

    const paid = await agent.get(`/api/orders/${order.id}`).expect(200);
    assert.equal(paid.body.data.paymentStatus, "SUCCESS");
    assert.equal(paid.body.data.status, "CONFIRMED", "verified payment confirms the order");
    assert.deepEqual(await stockOf(book.id), { onHand: 2, reserved: 0, available: 2 });
  });

  test("webhook with a bad signature is rejected and changes nothing", async () => {
    const { order } = await placeOnlineOrder();
    const payment = await prisma.payment.findFirstOrThrow({ where: { orderId: order.id } });
    const body = container.services.paymentService.buildDemoEvent(payment.providerPaymentId ?? "", "349.00", "success");

    const { app } = await import("./helpers");
    await request(app)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("X-Webhook-Signature", "0".repeat(64))
      .send(body.toString())
      .expect(401);

    const unchanged = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
    assert.equal(unchanged.status, "INITIATED");
  });

  test("duplicate webhooks are processed once (idempotency)", async () => {
    const { app } = await import("./helpers");
    const { order, book } = await placeOnlineOrder();
    const payment = await prisma.payment.findFirstOrThrow({ where: { orderId: order.id } });
    const service = container.services.paymentService;
    const body = service.buildDemoEvent(payment.providerPaymentId ?? "", "349.00", "success");
    const signature = service.sign(body);

    const send = () =>
      request(app)
        .post("/api/payments/webhook")
        .set("Content-Type", "application/json")
        .set("X-Webhook-Signature", signature)
        .send(body.toString());

    const first = await send().expect(200);
    const second = await send().expect(200);
    assert.equal(first.body.data.duplicate, false);
    assert.equal(second.body.data.duplicate, true);
    assert.deepEqual(await stockOf(book.id), { onHand: 2, reserved: 0, available: 2 }, "stock sold exactly once");
  });

  test("a tampered amount is refused", async () => {
    const { app } = await import("./helpers");
    const { order } = await placeOnlineOrder();
    const payment = await prisma.payment.findFirstOrThrow({ where: { orderId: order.id } });
    const service = container.services.paymentService;
    const body = service.buildDemoEvent(payment.providerPaymentId ?? "", "1.00", "success");

    await request(app)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("X-Webhook-Signature", service.sign(body))
      .send(body.toString())
      .expect(400);
  });

  test("admin cannot confirm an unpaid online order", async () => {
    const admin = await signedInAgent("ADMIN");
    const { order } = await placeOnlineOrder();
    const response = await admin.agent.patch(`/api/admin/orders/${order.id}/status`).send({ status: "CONFIRMED" }).expect(409);
    assert.equal(response.body.error.code, "PAYMENT_NOT_VERIFIED");
  });

  test("unpaid online orders expire and release stock", async () => {
    const { order, book } = await placeOnlineOrder();
    await prisma.order.update({ where: { id: order.id }, data: { createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) } });

    const expired = await container.services.orderService.expireStaleOnlineOrders();
    assert.equal(expired, 1);
    assert.deepEqual(await stockOf(book.id), { onHand: 3, reserved: 0, available: 3 });
    const updated = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    assert.equal(updated.orderStatus, "CANCELLED");
  });
});
