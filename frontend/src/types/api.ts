/**
 * Backend API ke response shapes (backend/src/models/*.ts se match karte hain).
 * Paise hamesha string mein aate hain, jaise "499.00".
 */

export type Role = "CUSTOMER" | "ADMIN";
export type BookStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";
export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "SHIPPED"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED"
  | "RETURNED"
  | "REFUNDED";
export type PaymentStatus = "INITIATED" | "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED" | "PARTIALLY_REFUNDED";
export type PaymentMethod = "ONLINE" | "COD";
export type ReviewStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: Role;
  hasPassword: boolean;
  createdAt: string;
}

export interface Address {
  id: string;
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
  bookCount?: number;
}

export interface Rating {
  average: number | null;
  count: number;
}

export interface BookSummary {
  id: string;
  title: string;
  subtitle: string | null;
  authorName: string;
  coverImageUrl: string | null;
  mrp: string;
  sellingPrice: string;
  discountPercent: number;
  status: BookStatus;
  category: { id: string; name: string; slug: string };
  rating: Rating;
  availableStock: number;
  inStock: boolean;
  lowStock: boolean;
}

export interface BookDetail extends BookSummary {
  publisher: string | null;
  isbn10: string | null;
  isbn13: string | null;
  language: string | null;
  description: string | null;
  relatedBooks: BookSummary[];
}

export interface AdminBook extends BookDetail {
  quantityOnHand: number;
  quantityReserved: number;
  reorderLevel: number;
  createdAt: string;
  updatedAt: string;
}

export type CartItemIssue = "UNAVAILABLE" | "OUT_OF_STOCK" | "INSUFFICIENT_STOCK" | null;

export interface CartItem {
  id: string;
  quantity: number;
  lineTotal: string;
  issue: CartItemIssue;
  book: BookSummary;
}

export interface Cart {
  id: string;
  items: CartItem[];
  itemCount: number;
  subtotal: string;
  hasIssues: boolean;
}

export interface Wishlist {
  id: string;
  items: { id: string; addedAt: string; book: BookSummary }[];
}

export interface OrderPreview {
  items: { bookId: string; title: string; quantity: number; unitPrice: string; lineTotal: string }[];
  subtotal: string;
  discountAmount: string;
  shippingAmount: string;
  taxAmount: string;
  totalAmount: string;
  couponCode: string | null;
  couponError: string | null;
  shippingPolicy: { flatFee: string; freeAbove: string };
  paymentMethods: { cod: boolean; online: boolean };
}

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus | null;
  subtotal: string;
  discountAmount: string;
  shippingAmount: string;
  taxAmount: string;
  totalAmount: string;
  shippingRecipient: string;
  shippingPhone: string;
  shippingAddress: {
    addressLine1: string;
    addressLine2: string | null;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  placedAt: string;
  itemCount: number;
  canCancel: boolean;
  canPay: boolean;
  items: {
    id: string;
    bookId: string;
    title: string;
    authorName: string | null;
    isbn: string | null;
    coverImageUrl: string | null;
    quantity: number;
    unitPrice: string;
    lineTotal: string;
  }[];
  statusHistory: { oldStatus: OrderStatus | null; newStatus: OrderStatus; note: string | null; at: string }[];
}

export interface AdminOrder extends Order {
  customer: { id: string; fullName: string; email: string; phone: string | null };
  allowedNextStatuses: OrderStatus[];
}

export interface Review {
  id: string;
  rating: number;
  reviewText: string | null;
  reviewerName: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface MyReview {
  id: string;
  rating: number;
  reviewText: string | null;
  status: ReviewStatus;
}

export interface PaymentConfig {
  cod: boolean;
  online: boolean;
  provider: string;
  isDemo: boolean;
}

export interface Dashboard {
  totals: { books: number; publishedBooks: number; customers: number; orders: number; sales: string };
  ordersByStatus: Record<OrderStatus, number>;
  stock: { lowStock: number; outOfStock: number };
  lowStockBooks: { bookId: string; title: string; authorName: string; availableStock: number; reorderLevel: number }[];
  recentOrders: AdminOrder[];
}

export interface Coupon {
  id: string;
  code: string;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: string;
  minimumOrderAmount: string;
  maxDiscountAmount: string | null;
  startsAt: string;
  expiresAt: string;
  usageLimit: number | null;
  isActive: boolean;
  timesUsed?: number;
}

export interface AdminCustomer extends User {
  accountStatus: "ACTIVE" | "BLOCKED" | "DEACTIVATED";
  orderCount: number;
}

export interface AdminReview {
  id: string;
  rating: number;
  reviewText: string | null;
  status: ReviewStatus;
  createdAt: string;
  customer: { id: string; fullName: string; email: string };
  book: { id: string; title: string };
}

export interface InventoryMovement {
  id: string;
  movementType: "RECEIPT" | "SALE" | "RETURN" | "ADJUSTMENT" | "RESERVATION_RELEASE";
  quantityChange: number;
  note: string | null;
  referenceType: string | null;
  actorName: string;
  createdAt: string;
}
