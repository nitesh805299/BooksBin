"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { CartLines } from "@/components/cart/CartLines";
import { useStore } from "@/components/providers/StoreProvider";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, Spinner } from "@/components/ui/States";
import { formatINR, plural } from "@/utils/format";

export default function CartPage() {
  return (
    <RequireAuth>
      <CartView />
    </RequireAuth>
  );
}

function CartView() {
  const { cart } = useStore();
  if (!cart) return <Spinner />;

  if (cart.items.length === 0) {
    return (
      <div className="px-5 py-10">
        <EmptyState title="Your bag is empty" action={<ButtonLink href="/shop">Browse the shop</ButtonLink>}>
          Books you add will wait here until you check out.
        </EmptyState>
      </div>
    );
  }

  const subtotal = Number(cart.subtotal);
  const shipping = subtotal >= 499 ? 0 : 49;

  return (
    <div className="mx-auto max-w-[1240px] px-5 pt-10 sm:pt-14">
      <h1 className="text-[clamp(2.2rem,5vw,3.2rem)]">Your bag</h1>
      <div className="mt-8 grid grid-cols-1 gap-12 lg:grid-cols-[1fr_22rem]">
        <div className="border-t border-rule">
          <CartLines cart={cart} />
        </div>
        <aside className="h-fit rounded-2xl bg-linen/70 p-6 lg:sticky lg:top-28">
          <h2 className="text-xl">Summary</h2>
          <dl className="mt-4 space-y-2 text-[0.92rem]">
            <div className="flex justify-between">
              <dt className="text-sage">Subtotal, {plural(cart.itemCount, "book")}</dt>
              <dd className="tabular-nums">{formatINR(cart.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sage">Estimated delivery</dt>
              <dd className="tabular-nums">{shipping === 0 ? "Free" : formatINR(shipping)}</dd>
            </div>
            <div className="flex justify-between border-t border-linen-deep pt-3 text-base font-semibold text-pine">
              <dt>Estimated total</dt>
              <dd className="tabular-nums">{formatINR(subtotal + shipping)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-[0.8rem] text-sage">Apply a coupon on the next step. The final total is confirmed at checkout.</p>
          <ButtonLink href="/checkout" size="lg" className={`mt-5 w-full ${cart.hasIssues ? "pointer-events-none opacity-50" : ""}`} aria-disabled={cart.hasIssues}>
            Check out
          </ButtonLink>
          {cart.hasIssues && <p className="mt-2 text-[0.8rem] text-danger">Fix the highlighted books to check out.</p>}
        </aside>
      </div>
    </div>
  );
}
