import { after, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { PASSWORD, app, container, createUser, prisma, resetDatabase, signedInAgent } from "./helpers";

beforeEach(resetDatabase);
after(() => prisma.$disconnect());

describe("registration", () => {
  test("creates a customer, hashes the password and signs them in", async () => {
    const agent = request.agent(app);
    const response = await agent
      .post("/api/auth/register")
      .send({ fullName: "Asha Kulkarni", email: "  Asha@Example.TEST ", password: "Reading123" })
      .expect(201);

    assert.equal(response.body.data.user.email, "asha@example.test", "email is normalised to lowercase");
    assert.equal(response.body.data.user.role, "CUSTOMER");
    assert.equal(response.body.data.user.passwordHash, undefined, "hash is never returned");

    const cookie = String(response.headers["set-cookie"]);
    assert.match(cookie, /bb_session=/);
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);

    const stored = await prisma.user.findUniqueOrThrow({ where: { email: "asha@example.test" } });
    assert.notEqual(stored.passwordHash, "Reading123");
    assert.match(stored.passwordHash ?? "", /^\$2[aby]\$/, "stored as a bcrypt hash");

    const me = await agent.get("/api/auth/me").expect(200);
    assert.equal(me.body.data.user.email, "asha@example.test");
  });

  test("cannot register as ADMIN by sending a role", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ fullName: "Sneaky", email: "sneaky@example.test", password: "Reading123", role: "ADMIN" })
      .expect(201);
    assert.equal(response.body.data.user.role, "CUSTOMER");
  });

  test("rejects a duplicate email regardless of case", async () => {
    await request(app).post("/api/auth/register").send({ fullName: "One", email: "dup@example.test", password: "Reading123" }).expect(201);
    const response = await request(app)
      .post("/api/auth/register")
      .send({ fullName: "Two", email: "DUP@example.test", password: "Reading123" })
      .expect(409);
    assert.equal(response.body.error.code, "EMAIL_TAKEN");
  });

  test("validates weak passwords and bad emails", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ fullName: "A", email: "not-an-email", password: "short" })
      .expect(400);
    assert.equal(response.body.error.code, "VALIDATION_ERROR");
    const fields = response.body.error.details.map((detail: { field: string }) => detail.field);
    assert.ok(fields.includes("email"));
    assert.ok(fields.includes("password"));
    assert.ok(fields.includes("fullName"));
  });
});

describe("login and logout", () => {
  test("wrong password and unknown email give the same error", async () => {
    const user = await createUser();
    const wrongPassword = await request(app).post("/api/auth/login").send({ email: user.email, password: "Wrong1234" }).expect(401);
    const unknownEmail = await request(app).post("/api/auth/login").send({ email: "nobody@example.test", password: "Wrong1234" }).expect(401);
    assert.equal(wrongPassword.body.error.message, unknownEmail.body.error.message);
  });

  test("blocked accounts cannot sign in and lose existing sessions", async () => {
    const { agent, user } = await signedInAgent();
    await agent.get("/api/cart").expect(200);

    await prisma.user.update({ where: { id: user.id }, data: { accountStatus: "BLOCKED" } });

    await agent.get("/api/cart").expect(401);
    await request(app).post("/api/auth/login").send({ email: user.email, password: PASSWORD }).expect(403);
  });

  test("logout clears the session", async () => {
    const { agent } = await signedInAgent();
    await agent.post("/api/auth/logout").expect(200);
    const me = await agent.get("/api/auth/me").expect(200);
    assert.equal(me.body.data.user, null);
    await agent.get("/api/cart").expect(401);
  });

  test("a forged session cookie is rejected", async () => {
    await request(app).get("/api/cart").set("Cookie", "bb_session=not.a.real.token").expect(401);
  });
});

describe("password reset", () => {
  test("reset link works once and the old password stops working", async () => {
    const user = await createUser();
    await request(app).post("/api/auth/forgot-password").send({ email: user.email }).expect(200);

    const message = container.services.notificationService.outbox.at(-1);
    assert.ok(message, "a reset message was sent");
    const token = new URL(/https?:\S+/.exec(message.body)?.[0] ?? "").searchParams.get("token");
    assert.ok(token);

    await request(app).post("/api/auth/reset-password").send({ token, password: "NewPass456" }).expect(200);
    // Same link second time: password-hash fingerprint changed, so the link is dead.
    await request(app).post("/api/auth/reset-password").send({ token, password: "Another789" }).expect(400);

    await request(app).post("/api/auth/login").send({ email: user.email, password: PASSWORD }).expect(401);
    await request(app).post("/api/auth/login").send({ email: user.email, password: "NewPass456" }).expect(200);
  });

  test("unknown emails get the same response and no message", async () => {
    const response = await request(app).post("/api/auth/forgot-password").send({ email: "ghost@example.test" }).expect(200);
    assert.match(response.body.data.message, /If an account exists/);
    assert.equal(container.services.notificationService.outbox.length, 0);
  });
});

describe("security middleware", () => {
  test("state-changing requests from another origin are refused", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .set("Origin", "https://evil.example")
      .send({ email: "a@b.test", password: "x" })
      .expect(403);
    assert.equal(response.body.error.code, "BAD_ORIGIN");
  });

  test("unknown routes return a JSON 404", async () => {
    const response = await request(app).get("/api/nope").expect(404);
    assert.equal(response.body.success, false);
  });
});
