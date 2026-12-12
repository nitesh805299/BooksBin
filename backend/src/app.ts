/**
 * Express application.
 *
 * Yeh file app ko "banati" hai: middlewares aur routes ko sahi order mein jodti hai.
 * Server ko start karna server.ts ka kaam hai. Dono alag isliye hain taaki tests
 * app ko bina port khole use kar sakein.
 *
 * Middleware ka order important hai — request upar se neeche guzarti hai:
 *   security headers -> logging -> CORS -> body parsing -> CSRF check -> routes -> 404 -> error handler
 */
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { type Container, createContainer } from "./container";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler";
import { requestLogger } from "./middlewares/requestLogger";
import { apiRateLimiter, csrfOriginCheck } from "./middlewares/security";
import { createApiRouter } from "./routes";

export function createApp(container: Container = createContainer()) {
  const app = express();

  // Production mein app proxies ke peeche chalti hai (Vercel rewrite -> Render load balancer).
  // Isse Express ko client ka asli IP milta hai (rate limiting ke liye zaroori).
  if (env.isProduction) app.set("trust proxy", env.trustProxyHops);
  app.disable("x-powered-by");

  // Security headers (X-Content-Type-Options, HSTS, etc.)
  app.use(helmet());
  app.use(requestLogger);

  // CORS: sirf hamara frontend browser se is API ko call kar sakta hai, cookies ke saath.
  app.use(cors({ origin: env.frontendUrl, credentials: true }));

  // Payment webhook ko JSON parser se PEHLE mount karte hain: signature check ke liye
  // body ke original bytes chahiye, parsed object nahi.
  app.post("/api/payments/webhook", express.raw({ type: "application/json", limit: "100kb" }), container.controllers.payment.webhook);

  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());
  app.use("/api", apiRateLimiter, csrfOriginCheck, createApiRouter(container));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
