/**
 * Express ke `Request` type mein hamare apne fields jodta hai.
 * Isse `req.user` likhne par TypeScript ko pata hota hai ki usme kya hai.
 */
import type { AuthUser } from "./auth";

declare global {
  namespace Express {
    interface Request {
      /** Authentication middleware ise set karta hai. */
      user?: AuthUser;
      /** Har request ka unique ID (logs mein dhoondhne ke liye). */
      requestId?: string;
    }
  }
}

export {};
