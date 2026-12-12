"use client";

/**
 * Bag ki lines — drawer aur /cart page dono mein same component.
 * Quantity badalne par backend se naya cart aata hai (wahi price aur stock ka sach hai).
 */
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { BookCover } from "@/components/books/BookCover";
import { useStore } from "@/components/providers/StoreProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { api, errorMessage } from "@/services/api";
import type { Cart, CartItem } from "@/types/api";
import { formatINR } from "@/utils/format";
import { QuantityStepper } from "./QuantityStepper";

const ISSUE_TEXT: Record<Exclude<CartItem["issue"], null>, string> = {
  UNAVAILABLE: "No longer sold. Remove it to check out.",
  OUT_OF_STOCK: "Out of stock right now.",
  INSUFFICIENT_STOCK: "Fewer copies left than you chose.",
};

export function CartLines({ cart, onNavigate }: { cart: Cart; onNavigate?: () => void }) {
  const { setCart } = useStore();
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function update(item: CartItem, quantity: number) {
    setBusyId(item.id);
    try {
      setCart(await api.patch<Cart>(`/cart/items/${item.id}`, { quantity }));
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(item: CartItem) {
    setBusyId(item.id);
    try {
      setCart(await api.delete<Cart>(`/cart/items/${item.id}`));
      toast(`Removed ${item.book.title}.`, "info");
    } catch (error) {
      toast(errorMessage(error), "error");
      setBusyId(null);
    }
  }

  return (
    <ul className="divide-y divide-rule">
      <AnimatePresence initial={false}>
        {cart.items.map((item) => (
          <motion.li
            key={item.id}
            layout
            exit={{ opacity: 0, height: 0, transition: { duration: 0.22 } }}
            className="flex gap-4 py-5"
            style={{ opacity: busyId === item.id ? 0.6 : 1 }}
          >
            <Link href={`/books/${item.book.id}`} onClick={onNavigate} className="w-16 shrink-0 sm:w-[4.5rem]">
              <BookCover title={item.book.title} src={item.book.coverImageUrl} sizes="sm" />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/books/${item.book.id}`} onClick={onNavigate} className="line-clamp-2 font-serif text-[1.02rem] leading-snug text-navy hover:underline">
                    {item.book.title}
                  </Link>
                  <p className="truncate text-[0.82rem] text-slate">{item.book.authorName}</p>
                </div>
                <p className="shrink-0 text-[0.95rem] font-semibold text-navy tabular-nums">{formatINR(item.lineTotal)}</p>
              </div>
              {item.issue && <p className="mt-1 text-[0.8rem] font-medium text-danger">{ISSUE_TEXT[item.issue]}</p>}
              <div className="mt-auto flex items-center justify-between pt-3">
                <QuantityStepper
                  value={item.quantity}
                  max={Math.max(item.quantity, Math.min(10, item.book.availableStock))}
                  onChange={(next) => update(item, next)}
                  disabled={busyId === item.id || item.issue === "UNAVAILABLE"}
                  label={`Quantity of ${item.book.title}`}
                />
                <button type="button" onClick={() => remove(item)} disabled={busyId === item.id} className="text-[0.82rem] text-slate underline-offset-4 hover:text-danger hover:underline">
                  Remove
                </button>
              </div>
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
