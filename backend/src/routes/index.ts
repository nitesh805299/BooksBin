/**
 * API routes — URL ko controller method se jodna.
 *
 * Routes mein koi logic nahi hota. Har line bas itna kehti hai:
 *   "is METHOD + URL par, pehle yeh middlewares chalao, phir yeh controller method".
 *
 * Saare routes `/api` ke neeche mount hote hain (app.ts dekho).
 */
import { Router } from "express";
import type { Container } from "../container";
import { authRateLimiter } from "../middlewares/security";
import { createAdminRouter } from "./admin.routes";

export function createApiRouter({ auth, controllers }: Container): Router {
  const router = Router();
  const { requireAuth, optionalAuth } = auth;

  // ── Health ──
  router.get("/health", (_req, res) => {
    res.json({ success: true, data: { service: "booksbin-backend", status: "ok", timestamp: new Date().toISOString() } });
  });

  // ── Authentication ──
  router.post("/auth/register", authRateLimiter, controllers.auth.register);
  router.post("/auth/login", authRateLimiter, controllers.auth.login);
  router.post("/auth/logout", controllers.auth.logout);
  router.get("/auth/me", optionalAuth, controllers.auth.me);
  router.post("/auth/forgot-password", authRateLimiter, controllers.auth.forgotPassword);
  router.post("/auth/reset-password", authRateLimiter, controllers.auth.resetPassword);

  // ── Profile & addresses (signed-in customer) ──
  router.put("/users/me", requireAuth, controllers.auth.updateProfile);
  router.put("/users/me/password", requireAuth, authRateLimiter, controllers.auth.changePassword);
  router.get("/addresses", requireAuth, controllers.address.list);
  router.post("/addresses", requireAuth, controllers.address.create);
  router.put("/addresses/:id", requireAuth, controllers.address.update);
  router.delete("/addresses/:id", requireAuth, controllers.address.remove);

  // ── Catalogue (public) ──
  router.get("/categories", controllers.catalogue.listCategories);
  router.get("/books", controllers.catalogue.listBooks);
  router.get("/books/:id", controllers.catalogue.getBook);
  router.get("/books/:id/reviews", controllers.catalogue.listReviews);
  router.get("/books/:id/reviews/mine", requireAuth, controllers.catalogue.getMyReview);
  router.post("/books/:id/reviews", requireAuth, controllers.catalogue.submitReview);

  // ── Cart ──
  router.get("/cart", requireAuth, controllers.cart.get);
  router.delete("/cart", requireAuth, controllers.cart.clear);
  router.post("/cart/items", requireAuth, controllers.cart.addItem);
  router.patch("/cart/items/:itemId", requireAuth, controllers.cart.updateItem);
  router.delete("/cart/items/:itemId", requireAuth, controllers.cart.removeItem);

  // ── Wishlist ──
  router.get("/wishlist", requireAuth, controllers.wishlist.get);
  router.post("/wishlist/items", requireAuth, controllers.wishlist.addItem);
  router.delete("/wishlist/items/:bookId", requireAuth, controllers.wishlist.removeItem);
  router.post("/wishlist/items/:bookId/move-to-cart", requireAuth, controllers.wishlist.moveToCart);

  // ── Orders ──
  router.post("/orders/preview", requireAuth, controllers.order.preview);
  router.post("/orders", requireAuth, controllers.order.place);
  router.get("/orders", requireAuth, controllers.order.list);
  router.get("/orders/:id", requireAuth, controllers.order.get);
  router.post("/orders/:id/cancel", requireAuth, controllers.order.cancel);

  // ── Payments ── (webhook route app.ts mein alag se mount hota hai, kyunki use raw body chahiye)
  router.get("/payments/config", controllers.payment.config);
  router.post("/payments/create", requireAuth, controllers.payment.create);
  router.post("/payments/demo/simulate", requireAuth, controllers.payment.simulate);

  // ── Admin ──
  router.use("/admin", createAdminRouter({ auth, controllers }));

  return router;
}
