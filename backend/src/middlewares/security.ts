/**
 * Security middlewares: rate limiting aur CSRF origin check.
 */
import type { NextFunction, Request, Response } from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";

const rateLimitBody = (message: string) => ({
  success: false,
  error: { code: "TOO_MANY_REQUESTS", message },
});

/**
 * Login / register / password reset par sakht limit.
 * Isse koi hazaron passwords try karke account nahi tod sakta (brute force).
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => env.isTest,
  message: rateLimitBody("Too many attempts. Please wait a few minutes and try again."),
});

/** Baaki API par halki limit, taaki koi ek client server ko overload na kare. */
export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => env.isTest,
  message: rateLimitBody("Too many requests. Please slow down."),
});

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF protection.
 *
 * Hum login ko cookie mein rakhte hain, aur browser cookie har request ke saath
 * khud bhej deta hai. Isliye koi doosri website chupke se hamare API par
 * "order place karo" jaisi request bhijwa sakti hai. Bachaav: data badalne wali
 * har request ka `Origin` header hamare frontend ka hi hona chahiye.
 * (Cookie par SameSite=Lax doosri layer hai.)
 */
export function csrfOriginCheck(req: Request, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get("origin");
  // Origin header na ho = browser nahi (Postman, server-to-server). Unke paas user ki cookie bhi nahi hoti.
  if (!origin || origin === env.frontendUrl) return next();

  next(AppError.forbidden("Request origin is not allowed.", "BAD_ORIGIN"));
}
