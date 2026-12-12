"use client";

/**
 * Bag drawer — right side se slide hota hai. Focus drawer ke andar rehta hai aur Escape se band.
 */
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { useStore } from "@/components/providers/StoreProvider";
import { ButtonLink } from "@/components/ui/Button";
import { formatINR, plural } from "@/utils/format";
import { CartLines } from "./CartLines";

const FREE_SHIPPING_ABOVE = 499;

export function CartDrawer() {
  return (
    <Suspense>
      <Drawer />
    </Suspense>
  );
}

function Drawer() {
  const { cart, cartOpen, setCartOpen } = useStore();
  const pathname = usePathname();
  const panelRef = useRef<HTMLDivElement>(null);
  const close = () => setCartOpen(false);

  useEffect(() => {
    setCartOpen(false);
  }, [pathname, setCartOpen]);

  useEffect(() => {
    if (!cartOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    const timer = setTimeout(() => panelRef.current?.querySelector<HTMLElement>("button, a")?.focus(), 80);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCartOpen(false);
      // Tab ko drawer ke andar ghumao (focus trap).
      if (event.key === "Tab" && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, [cartOpen, setCartOpen]);

  const subtotal = Number(cart?.subtotal ?? 0);
  const toFree = Math.max(0, FREE_SHIPPING_ABOVE - subtotal);
  const empty = !cart || cart.items.length === 0;

  return (
    <AnimatePresence>
      {cartOpen && (
        <div className="fixed inset-0 z-[60]">
          <motion.button type="button" aria-label="Close bag" className="absolute inset-0 bg-navy/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Your bag"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 40 }}
            className="absolute inset-y-0 right-0 flex w-full max-w-[26rem] flex-col bg-paper shadow-[-24px_0_48px_-24px_rgba(20,33,61,0.35)]"
          >
            <div className="flex items-center justify-between border-b border-rule px-6 py-4">
              <h2 className="text-2xl">
                Your bag {cart && cart.itemCount > 0 && <span className="font-sans text-base text-slate">({cart.itemCount})</span>}
              </h2>
              <button type="button" onClick={close} className="grid size-10 place-items-center rounded-full hover:bg-navy/5" aria-label="Close bag">
                <X className="size-5" />
              </button>
            </div>

            {empty ? (
              <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
                <p className="font-serif text-2xl text-navy">Your bag is empty</p>
                <p className="mt-2 text-sm text-slate">Books you add will wait here until you check out.</p>
                <ButtonLink href="/shop" className="mt-6" onClick={close}>
                  Browse the shop
                </ButtonLink>
              </div>
            ) : (
              <>
                {toFree > 0 ? (
                  <div className="border-b border-rule bg-linen/60 px-6 py-3 text-[0.85rem] text-ink">
                    Add {formatINR(toFree)} more for free delivery.
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-linen-deep">
                      <motion.div className="h-full rounded-full bg-gilt" initial={false} animate={{ width: `${Math.min(100, (subtotal / FREE_SHIPPING_ABOVE) * 100)}%` }} transition={{ duration: 0.5, ease: "easeOut" }} />
                    </div>
                  </div>
                ) : (
                  <p className="border-b border-rule bg-success-soft/70 px-6 py-3 text-[0.85rem] text-success">Your order qualifies for free delivery.</p>
                )}
                <div className="flex-1 overflow-y-auto px-6">
                  <CartLines cart={cart} onNavigate={close} />
                </div>
                <div className="border-t border-rule px-6 pt-4 pb-6">
                  <div className="flex items-baseline justify-between">
                    <span className="text-slate">Subtotal, {plural(cart.itemCount, "book")}</span>
                    <span className="font-serif text-2xl text-navy tabular-nums">{formatINR(cart.subtotal)}</span>
                  </div>
                  <p className="mt-1 text-[0.8rem] text-slate">Delivery and coupons are worked out at checkout.</p>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <ButtonLink href="/cart" variant="secondary" onClick={close}>
                      View bag
                    </ButtonLink>
                    <ButtonLink href="/checkout" onClick={close} aria-disabled={cart.hasIssues} className={cart.hasIssues ? "pointer-events-none opacity-50" : ""}>
                      Check out
                    </ButtonLink>
                  </div>
                  {cart.hasIssues && <p className="mt-2 text-[0.8rem] text-danger">Fix the highlighted books to check out.</p>}
                </div>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
