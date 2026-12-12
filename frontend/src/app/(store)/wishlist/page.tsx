"use client";

import { useEffect, useState } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { BookCard, BookCardSkeleton, BookGrid } from "@/components/books/BookCard";
import { useStore } from "@/components/providers/StoreProvider";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, ErrorNote } from "@/components/ui/States";
import { api, errorMessage } from "@/services/api";
import type { Wishlist } from "@/types/api";

export default function WishlistPage() {
  return (
    <RequireAuth>
      <WishlistView />
    </RequireAuth>
  );
}

function WishlistView() {
  const { wishlistIds, setWishlist } = useStore();
  const [wishlist, setLocal] = useState<Wishlist | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<Wishlist>("/wishlist")
      .then((data) => {
        setLocal(data);
        setWishlist(data);
      })
      .catch((err) => setError(errorMessage(err)));
  }, [setWishlist]);

  // Heart dabaane par book list se turant hat jaati hai.
  const items = wishlist?.items.filter((item) => wishlistIds.has(item.book.id)) ?? [];

  return (
    <div className="mx-auto max-w-[1240px] px-5 pt-10 sm:pt-14">
      <h1 className="text-[clamp(2.2rem,5vw,3.2rem)]">Wishlist</h1>
      <p className="mt-2 text-slate">Books you saved for later. Prices and stock are current.</p>
      <div className="mt-10">
        {error ? (
          <ErrorNote>{error}</ErrorNote>
        ) : !wishlist ? (
          <BookGrid>
            {Array.from({ length: 5 }, (_, index) => (
              <BookCardSkeleton key={index} />
            ))}
          </BookGrid>
        ) : items.length === 0 ? (
          <EmptyState title="Nothing saved yet" action={<ButtonLink href="/shop">Find something to read</ButtonLink>}>
            Tap the heart on any book to keep it here.
          </EmptyState>
        ) : (
          <BookGrid>
            {items.map((item) => (
              <BookCard key={item.id} book={item.book} />
            ))}
          </BookGrid>
        )}
      </div>
    </div>
  );
}
