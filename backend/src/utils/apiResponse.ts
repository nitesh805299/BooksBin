/**
 * Har successful API response ka ek hi shape:
 *   { "success": true, "data": ..., "meta": { ...pagination } }
 *
 * Error response ka shape errorHandler middleware banata hai:
 *   { "success": false, "error": { "code": "...", "message": "..." } }
 */
import type { Response } from "express";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function sendSuccess<T>(res: Response, data: T, statusCode = 200, meta?: PaginationMeta) {
  return res.status(statusCode).json({ success: true, data, ...(meta ? { meta } : {}) });
}

export function buildPaginationMeta(page: number, limit: number, total: number): PaginationMeta {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}
