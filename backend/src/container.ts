/**
 * Container (Composition Root) — yahan poori application "judti" hai.
 *
 * Har class apni zaroorat ki cheezein constructor se leti hai (ise Dependency Injection kehte hain):
 *
 *     Repository  <- ko chahiye ->  Prisma client
 *     Service     <- ko chahiye ->  Repositories (aur kabhi doosri services)
 *     Controller  <- ko chahiye ->  Services
 *
 * Koi class apni dependency khud `new` nahi karti. Fayda: tests mein asli repository ki jagah
 * nakli de sakte hain, aur ek nazar mein dikh jata hai ki kaun kis par depend karta hai.
 */
import { prisma, runInTransaction } from "./config/prisma";
import { AddressController } from "./controllers/AddressController";
import { AdminCatalogueController, AdminController, AdminOrderController } from "./controllers/AdminController";
import { AuthController } from "./controllers/AuthController";
import { CartController, WishlistController } from "./controllers/CartController";
import { CatalogueController } from "./controllers/CatalogueController";
import { OrderController, PaymentController } from "./controllers/OrderController";
import { createAuthMiddleware } from "./middlewares/auth";
import { AddressRepository } from "./repositories/AddressRepository";
import { BookRepository } from "./repositories/BookRepository";
import { CartRepository } from "./repositories/CartRepository";
import { CategoryRepository } from "./repositories/CategoryRepository";
import { CouponRepository } from "./repositories/CouponRepository";
import { InventoryRepository } from "./repositories/InventoryRepository";
import { OrderRepository } from "./repositories/OrderRepository";
import { PaymentRepository } from "./repositories/PaymentRepository";
import { ReviewRepository } from "./repositories/ReviewRepository";
import { UserRepository } from "./repositories/UserRepository";
import { WishlistRepository } from "./repositories/WishlistRepository";
import { AddressService } from "./services/AddressService";
import { AdminCatalogueService } from "./services/AdminCatalogueService";
import { AdminService } from "./services/AdminService";
import { AuthService } from "./services/AuthService";
import { CartService } from "./services/CartService";
import { CatalogueService } from "./services/CatalogueService";
import { NotificationService } from "./services/NotificationService";
import { OrderService } from "./services/OrderService";
import { PaymentService } from "./services/PaymentService";
import { PricingService } from "./services/PricingService";
import { ReviewService } from "./services/ReviewService";
import { WishlistService } from "./services/WishlistService";

export function createContainer() {
  // ── Tier 3: Data Access ──
  const userRepository = new UserRepository(prisma);
  const addressRepository = new AddressRepository(prisma);
  const categoryRepository = new CategoryRepository(prisma);
  const bookRepository = new BookRepository(prisma);
  const inventoryRepository = new InventoryRepository(prisma);
  const cartRepository = new CartRepository(prisma);
  const wishlistRepository = new WishlistRepository(prisma);
  const couponRepository = new CouponRepository(prisma);
  const orderRepository = new OrderRepository(prisma);
  const paymentRepository = new PaymentRepository(prisma);
  const reviewRepository = new ReviewRepository(prisma);

  // ── Tier 2: Business Logic ──
  const notificationService = new NotificationService();
  const authService = new AuthService(userRepository, notificationService);
  const addressService = new AddressService(addressRepository, runInTransaction);
  const catalogueService = new CatalogueService(bookRepository, categoryRepository, reviewRepository);
  const cartService = new CartService(cartRepository, bookRepository);
  const wishlistService = new WishlistService(wishlistRepository, bookRepository, cartService);
  const pricingService = new PricingService(couponRepository);
  const orderService = new OrderService(
    orderRepository,
    cartRepository,
    addressRepository,
    inventoryRepository,
    paymentRepository,
    pricingService,
    notificationService,
    runInTransaction,
  );
  const paymentService = new PaymentService(
    paymentRepository,
    orderRepository,
    userRepository,
    orderService,
    notificationService,
    runInTransaction,
  );
  const reviewService = new ReviewService(reviewRepository, bookRepository, orderRepository);
  const adminCatalogueService = new AdminCatalogueService(
    bookRepository,
    categoryRepository,
    inventoryRepository,
    runInTransaction,
  );
  const adminService = new AdminService(
    bookRepository,
    userRepository,
    orderRepository,
    paymentRepository,
    inventoryRepository,
    couponRepository,
  );

  // ── Tier 1: Presentation / API ──
  return {
    auth: createAuthMiddleware(authService),
    controllers: {
      auth: new AuthController(authService),
      address: new AddressController(addressService),
      catalogue: new CatalogueController(catalogueService, reviewService),
      cart: new CartController(cartService),
      wishlist: new WishlistController(wishlistService),
      order: new OrderController(orderService),
      payment: new PaymentController(paymentService),
      adminCatalogue: new AdminCatalogueController(adminCatalogueService),
      adminOrder: new AdminOrderController(orderService),
      admin: new AdminController(adminService, reviewService),
    },
    // Tests aur background jobs ke liye services bhi bahar di jaati hain.
    services: { orderService, paymentService, notificationService },
  };
}

export type Container = ReturnType<typeof createContainer>;
