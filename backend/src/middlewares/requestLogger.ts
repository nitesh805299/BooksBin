/**
 * Har request ko ek ID deta hai aur poora hone par ek line log karta hai:
 *   GET /api/books 200 12ms (a1b2c3d4)
 * Password ya token kabhi log nahi hote — sirf method, path, status aur time.
 */
import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env";

export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const requestId = randomUUID().slice(0, 8);
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  if (!env.isTest) {
    const startedAt = process.hrtime.bigint();
    res.on("finish", () => {
      const ms = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
      console.log(`${req.method} ${req.path} ${res.statusCode} ${ms.toFixed(0)}ms (${requestId})`);
    });
  }

  next();
}
