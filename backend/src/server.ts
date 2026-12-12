/**
 * Server entry point.
 *
 * `npm run dev` isi file ko chalata hai. Yeh app banata hai, port par HTTP requests
 * sunna shuru karta hai, aur band hote waqt database connection saaf-suthra band karta hai.
 */
import { createApp } from "./app";
import { env } from "./config/env";
import { prisma } from "./config/prisma";
import { createContainer } from "./container";

const container = createContainer();
const app = createApp(container);

const server = app.listen(env.port, () => {
  console.log(`BooksBin backend running at http://localhost:${env.port} (${env.nodeEnv})`);
  console.log(`Health check: http://localhost:${env.port}/api/health`);
});

// Background job: jin online orders ka payment time par nahi aaya, unka reserved stock wapas free karo.
const EXPIRY_CHECK_INTERVAL_MS = 5 * 60 * 1000;
const expiryTimer = setInterval(() => {
  container.services.orderService
    .expireStaleOnlineOrders()
    .then((count) => {
      if (count > 0) console.log(`[orders] expired ${count} unpaid online order(s)`);
    })
    .catch((error: unknown) => console.error("[orders] expiry job failed", error));
}, EXPIRY_CHECK_INTERVAL_MS);
expiryTimer.unref();

// Graceful shutdown: chalti requests poori hone do, phir database connection band karo.
function shutdown(signal: string) {
  console.log(`${signal} received, shutting down...`);
  clearInterval(expiryTimer);
  server.close(() => {
    prisma.$disconnect().finally(() => process.exit(0));
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
