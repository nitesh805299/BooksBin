/**
 * Admin routes — /api/admin/...
 *
 * `router.use(requireAuth, requireAdmin)` sabse upar hai, isliye neeche ka HAR route
 * apne aap protected hai. Naya admin route jodte waqt protection bhoolne ka chance nahi.
 */
import { Router } from "express";
import type { Container } from "../container";

export function createAdminRouter({ auth, controllers }: Pick<Container, "auth" | "controllers">): Router {
  const router = Router();
  const { adminCatalogue, adminOrder, admin } = controllers;

  router.use(auth.requireAuth, auth.requireAdmin);

  router.get("/dashboard", admin.dashboard);

  // Books
  router.get("/books", adminCatalogue.listBooks);
  router.post("/books", adminCatalogue.createBook);
  router.get("/books/:id", adminCatalogue.getBook);
  router.put("/books/:id", adminCatalogue.updateBook);
  router.patch("/books/:id/status", adminCatalogue.setBookStatus);
  router.delete("/books/:id", adminCatalogue.archiveBook);

  // Categories
  router.get("/categories", adminCatalogue.listCategories);
  router.post("/categories", adminCatalogue.createCategory);
  router.put("/categories/:id", adminCatalogue.updateCategory);

  // Inventory
  router.patch("/inventory/:bookId", adminCatalogue.adjustInventory);
  router.get("/inventory/:bookId/movements", adminCatalogue.listMovements);

  // Orders
  router.get("/orders", adminOrder.list);
  router.get("/orders/:id", adminOrder.get);
  router.patch("/orders/:id/status", adminOrder.updateStatus);

  // Customers
  router.get("/customers", admin.listCustomers);

  // Coupons
  router.get("/coupons", admin.listCoupons);
  router.post("/coupons", admin.createCoupon);
  router.put("/coupons/:id", admin.updateCoupon);

  // Reviews
  router.get("/reviews", admin.listReviews);
  router.patch("/reviews/:id", admin.moderateReview);

  return router;
}
