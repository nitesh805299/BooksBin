-- Database Design v1.0 ke CHECK rules. Prisma schema CHECK constraints likh nahi sakta,
-- isliye yeh SQL migration haath se likhi gayi hai. Yeh database ki "aakhri deewar" hai:
-- code mein bug ho tab bhi PostgreSQL galat data save nahi hone dega.

-- Stock kabhi negative nahi, aur reserved copies shelf ki copies se zyada nahi.
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_quantity_on_hand_check" CHECK ("quantity_on_hand" >= 0);
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_quantity_reserved_check" CHECK ("quantity_reserved" >= 0);
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_reserved_within_on_hand_check" CHECK ("quantity_reserved" <= "quantity_on_hand");
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_reorder_level_check" CHECK ("reorder_level" >= 0);

-- Prices non-negative; selling price MRP se zyada nahi.
ALTER TABLE "books" ADD CONSTRAINT "books_prices_check" CHECK ("mrp" >= 0 AND "selling_price" >= 0 AND "selling_price" <= "mrp");

-- Quantities positive.
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_quantity_check" CHECK ("quantity" > 0);
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_quantity_check" CHECK ("quantity" > 0);
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_amounts_check" CHECK ("unit_price" >= 0 AND "line_total" >= 0);

-- Order amounts non-negative.
ALTER TABLE "orders" ADD CONSTRAINT "orders_amounts_check" CHECK (
  "subtotal" >= 0 AND "discount_amount" >= 0 AND "shipping_amount" >= 0 AND "tax_amount" >= 0 AND "total_amount" >= 0
);
ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_check" CHECK ("amount" >= 0);

-- Coupons.
ALTER TABLE "coupons" ADD CONSTRAINT "coupons_values_check" CHECK (
  "discount_value" > 0
  AND "minimum_order_amount" >= 0
  AND ("max_discount_amount" IS NULL OR "max_discount_amount" >= 0)
  AND ("usage_limit" IS NULL OR "usage_limit" > 0)
  AND ("discount_type" <> 'PERCENTAGE' OR "discount_value" <= 100)
  AND "starts_at" < "expires_at"
);

-- Review rating 1 se 5.
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_rating_check" CHECK ("rating" BETWEEN 1 AND 5);

-- Email hamesha lowercase (case-only duplicates impossible), coupon code hamesha uppercase.
ALTER TABLE "users" ADD CONSTRAINT "users_email_lowercase_check" CHECK ("email" = lower("email"));
ALTER TABLE "coupons" ADD CONSTRAINT "coupons_code_uppercase_check" CHECK ("code" = upper("code"));

-- Ek user ka sirf ek default address.
CREATE UNIQUE INDEX "addresses_one_default_per_user" ON "addresses" ("user_id") WHERE "is_default";
