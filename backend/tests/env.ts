/**
 * Test environment. Har test file ki PEHLI import yahi honi chahiye.
 *
 * Tests ek alag database (`booksbin_test`) par chalte hain, taaki development ka
 * data kabhi kharab na ho. Yeh file DATABASE_URL ko us test database par mod deti hai
 * — app ke load hone se pehle.
 */
try {
  process.loadEnvFile();
} catch {
  // .env na ho to variables bahar se aane chahiye.
}

const devUrl = process.env["DATABASE_URL"];
if (!devUrl) throw new Error("DATABASE_URL is not set — cannot derive the test database URL.");

const testUrl = new URL(devUrl);
testUrl.pathname = "/booksbin_test";

process.env["NODE_ENV"] = "test";
process.env["DATABASE_URL"] = testUrl.toString();
process.env["PAYMENT_PROVIDER"] = "demo";
process.env["PAYMENT_WEBHOOK_SECRET"] = "test-webhook-secret-0123456789";
process.env["SHIPPING_FLAT_FEE"] = "49";
process.env["FREE_SHIPPING_THRESHOLD"] = "499";
process.env["FRONTEND_URL"] = "http://localhost:3000";

export const TEST_DATABASE_URL = testUrl.toString();
export const ADMIN_DATABASE_URL = (() => {
  const url = new URL(devUrl);
  url.pathname = "/postgres";
  return url.toString();
})();
