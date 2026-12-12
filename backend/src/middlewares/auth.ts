/**
 * Authentication (aap kaun ho?) aur Authorization (aapko iski ijazat hai?).
 *
 * Yeh middlewares routes par lagte hain:
 *   router.get("/cart", auth.requireAuth, ...)          -> sirf signed-in user
 *   router.use(auth.requireAuth, auth.requireAdmin)      -> sirf Admin
 *
 * Frontend mein admin button chhupana kaafi nahi hai — asli check yahan server par hota hai.
 */
import type { CookieOptions, NextFunction, Request, RequestHandler, Response } from "express";
import { env } from "../config/env";
import type { AuthService } from "../services/AuthService";
import { AppError } from "../utils/AppError";

export const SESSION_COOKIE = "bb_session";

/**
 * Session cookie ki settings:
 *  - httpOnly: JavaScript cookie padh nahi sakta (XSS se token chori nahi hota)
 *  - secure:   production mein sirf HTTPS par bheji jaati hai
 *  - sameSite: doosri websites se aayi POST requests ke saath nahi jaati (CSRF bachaav)
 */
export function sessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: env.sessionDays * 24 * 60 * 60 * 1000,
  };
}

export interface AuthMiddleware {
  requireAuth: RequestHandler;
  optionalAuth: RequestHandler;
  requireAdmin: RequestHandler;
}

export function createAuthMiddleware(authService: AuthService): AuthMiddleware {
  async function loadUser(req: Request) {
    const token: unknown = req.cookies?.[SESSION_COOKIE];
    if (typeof token !== "string" || token === "") return;
    const user = await authService.getUserFromSessionToken(token);
    if (user) req.user = user;
  }

  return {
    /** Signed-in hona zaroori hai, warna 401. */
    async requireAuth(req: Request, _res: Response, next: NextFunction) {
      await loadUser(req);
      if (!req.user) throw AppError.unauthorized();
      next();
    },

    /** Sign-in optional: user ho to `req.user` set, na ho to bhi request aage jaati hai. */
    async optionalAuth(req: Request, _res: Response, next: NextFunction) {
      await loadUser(req);
      next();
    },

    /** requireAuth ke baad lagta hai. Customer ko 403 milta hai. */
    requireAdmin(req: Request, _res: Response, next: NextFunction) {
      if (!req.user) throw AppError.unauthorized();
      if (req.user.role !== "ADMIN") throw AppError.forbidden("Administrator access is required.");
      next();
    },
  };
}

/** Controller helper: `req.user` nikalta hai, aur TypeScript ko guarantee deta hai ki woh hai. */
export function currentUser(req: Request) {
  if (!req.user) throw AppError.unauthorized();
  return req.user;
}
