/**
 * Central error handling.
 *
 * Application mein kahin bhi error throw ho — controller, service ya repository —
 * Express use yahan le aata hai. Yahi ek jagah tay karti hai ki client ko kaunsa
 * HTTP status aur message milega. Andar ki technical details (stack trace, SQL)
 * kabhi client ko nahi bheji jaati.
 */
import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { Prisma } from "../generated/prisma/client";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";

interface ErrorBody {
  success: false;
  error: { code: string; message: string; details?: unknown };
}

function body(code: string, message: string, details?: unknown): ErrorBody {
  return { success: false, error: { code, message, ...(details !== undefined ? { details } : {}) } };
}

/** Jis URL ka koi route nahi bana, uske liye 404. */
export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json(body("ROUTE_NOT_FOUND", `No route for ${req.method} ${req.path}`));
}

// Express error-handler ko pehchanne ke liye 4 parameters zaroori hain, bhale `next` use na ho.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  // 1. Hamari apni business errors
  if (err instanceof AppError) {
    return res.status(err.statusCode).json(body(err.code, err.message, err.details));
  }

  // 2. Zod validation: request ka data galat format mein tha
  if (err instanceof ZodError) {
    const fields = err.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
    return res.status(400).json(body("VALIDATION_ERROR", "Some of the submitted information is not valid.", fields));
  }

  // 3. Database constraint errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return res.status(409).json(body("DUPLICATE", "A record with these details already exists."));
    }
    if (err.code === "P2025") {
      return res.status(404).json(body("NOT_FOUND", "Resource not found."));
    }
    if (err.code === "P2003") {
      return res.status(409).json(body("IN_USE", "This record is linked to other records and cannot be changed this way."));
    }
  }

  // 4. Body mein toota hua JSON
  if (err instanceof SyntaxError && "body" in err) {
    return res.status(400).json(body("INVALID_JSON", "Request body is not valid JSON."));
  }

  // 5. Baaki sab = hamari galti (bug). Log karo, client ko sirf generic message do.
  if (!env.isTest) {
    console.error(`[error] ${req.requestId ?? "-"} ${req.method} ${req.originalUrl}`, err);
  }
  return res.status(500).json(body("INTERNAL_ERROR", "Something went wrong on our side. Please try again."));
}
