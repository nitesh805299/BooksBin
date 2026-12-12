"use client";

import { useState } from "react";
import { QuantityStepper } from "@/components/cart/QuantityStepper";
import type { BookDetail } from "@/types/api";
import { AddToBagButton } from "./AddToBagButton";
import { WishlistButton } from "./WishlistButton";

export function BookPurchasePanel({ book }: { book: BookDetail }) {
  const [quantity, setQuantity] = useState(1);
  const max = Math.min(10, book.availableStock);

  return (
    <div className="mt-6">
      <p className="mb-4 text-[0.9rem]">
        {book.inStock ? (
          book.lowStock ? (
            <span className="font-medium text-moss">Only {book.availableStock} {book.availableStock === 1 ? "copy" : "copies"} left</span>
          ) : (
            <span className="font-medium text-success">In stock, ships in 2 to 3 days</span>
          )
        ) : (
          <span className="font-medium text-danger">Out of stock. Save it to your wishlist and check back soon.</span>
        )}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {book.inStock && <QuantityStepper value={quantity} max={max} onChange={setQuantity} label="Quantity" className="h-[3.25rem] [&>button]:size-[3.25rem]" />}
        <AddToBagButton bookId={book.id} title={book.title} quantity={quantity} disabled={!book.inStock} />
        <WishlistButton bookId={book.id} title={book.title} size="lg" className="size-[3.25rem]" />
      </div>
    </div>
  );
}
