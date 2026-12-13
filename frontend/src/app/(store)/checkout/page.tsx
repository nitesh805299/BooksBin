"use client";

/**
 * Checkout: address chuno -> payment method chuno -> order place karo.
 * Total yahan sirf DIKHAYA jaata hai; backend order banate waqt sab dobara khud calculate karta hai.
 */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AddressForm, AddressText } from "@/components/account/AddressForm";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { BookCover } from "@/components/books/BookCover";
import { useStore } from "@/components/providers/StoreProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState, ErrorNote, Spinner } from "@/components/ui/States";
import { api, errorMessage } from "@/services/api";
import type { Address, Order, OrderPreview, PaymentMethod } from "@/types/api";
import { cn } from "@/utils/cn";
import { formatINR } from "@/utils/format";

export default function CheckoutPage() {
  return (
    <RequireAuth>
      <Checkout />
    </RequireAuth>
  );
}

function Checkout() {
  const router = useRouter();
  const toast = useToast();
  const { cart, refreshCart } = useStore();
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [addressId, setAddressId] = useState<string | null>(null);
  const [addingAddress, setAddingAddress] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("COD");
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<string | null>(null);
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    api
      .get<Address[]>("/addresses")
      .then((list) => {
        setAddresses(list);
        setAddressId(list.find((address) => address.isDefault)?.id ?? list[0]?.id ?? null);
        setAddingAddress(list.length === 0);
      })
      .catch((error) => setLoadError(errorMessage(error)));
  }, []);

  const loadPreview = useCallback(async (code: string | null) => {
    const result = await api.post<OrderPreview>("/orders/preview", { couponCode: code });
    setPreview(result);
    return result;
  }, []);

  // Bag badle (ya page khule) to summary dobara lo. Coupon laga ho to usi ke saath.
  const itemCount = cart?.itemCount;
  useEffect(() => {
    // Order place hote hi bag khaali hota hai — tab summary ko ₹0 par mat badlo.
    if (itemCount === 0) return;
    let cancelled = false;
    api
      .post<OrderPreview>("/orders/preview", { couponCode: null })
      .then((result) => !cancelled && setPreview(result))
      .catch((error) => !cancelled && setLoadError(errorMessage(error)));
    return () => {
      cancelled = true;
    };
  }, [itemCount]);

  async function applyCoupon(event: React.FormEvent) {
    event.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    const result = await loadPreview(code);
    if (result.couponError) {
      setCoupon(null);
      toast(result.couponError, "error");
    } else {
      setCoupon(code);
      toast(`Coupon ${code} applied.`);
    }
  }

  async function removeCoupon() {
    setCoupon(null);
    setCouponInput("");
    await loadPreview(null);
  }

  async function placeOrder() {
    if (!addressId) {
      toast("Choose a delivery address.", "error");
      return;
    }
    setPlacing(true);
    try {
      const order = await api.post<Order>("/orders", { addressId, paymentMethod: method, couponCode: coupon });
      await refreshCart();
      router.push(method === "ONLINE" ? `/checkout/pay/${order.id}` : `/account/orders/${order.id}?placed=1`);
    } catch (error) {
      toast(errorMessage(error), "error");
      await refreshCart();
      await loadPreview(coupon).catch(() => undefined);
      setPlacing(false);
    }
  }

  if (loadError) return <div className="px-5 py-16"><ErrorNote>{loadError}</ErrorNote></div>;
  if (!cart || !addresses || !preview) return <Spinner />;
  if (cart.items.length === 0 && !placing) {
    return (
      <div className="px-5 py-10">
        <EmptyState title="Your bag is empty" action={<ButtonLink href="/shop">Browse the shop</ButtonLink>}>
          Add a book or two before checking out.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1240px] px-5 pt-10 sm:pt-14">
      <h1 className="text-[clamp(2.2rem,5vw,3.2rem)]">Checkout</h1>

      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[1fr_24rem]">
        <ol className="space-y-12">
          {/* Step 1 */}
          <li>
            <StepTitle number={1} title="Delivery address" />
            {addingAddress ? (
              <div className="rounded-2xl border border-rule bg-white/50 p-5 sm:p-6">
                <AddressForm
                  submitLabel="Deliver to this address"
                  onSaved={(saved) => {
                    setAddresses((list) => [...(list ?? []).map((item) => (saved.isDefault ? { ...item, isDefault: false } : item)), saved]);
                    setAddressId(saved.id);
                    setAddingAddress(false);
                  }}
                  onCancel={addresses.length > 0 ? () => setAddingAddress(false) : undefined}
                />
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {addresses.map((address) => (
                  <label
                    key={address.id}
                    className={cn(
                      "cursor-pointer rounded-2xl border p-4 transition-colors",
                      addressId === address.id ? "border-pine bg-white shadow-[0_0_0_1px_var(--color-pine)]" : "border-rule hover:border-pine/40",
                    )}
                  >
                    <input type="radio" name="address" className="sr-only" checked={addressId === address.id} onChange={() => setAddressId(address.id)} />
                    <span className="block font-semibold text-pine">{address.recipientName}</span>
                    <AddressText address={address} />
                    <span className="mt-1 block text-[0.85rem] text-sage">{address.phone}</span>
                  </label>
                ))}
                <button type="button" onClick={() => setAddingAddress(true)} className="rounded-2xl border border-dashed border-pine/25 p-4 text-left text-[0.92rem] font-semibold text-pine hover:border-pine/50 hover:bg-white/50">
                  Add a new address
                </button>
              </div>
            )}
          </li>

          {/* Step 2 */}
          <li>
            <StepTitle number={2} title="Payment" />
            <div className="grid gap-3 sm:grid-cols-2">
              <PaymentOption active={method === "COD"} onSelect={() => setMethod("COD")} title="Cash on delivery">
                Pay in cash or UPI when the parcel arrives.
              </PaymentOption>
              <PaymentOption active={method === "ONLINE"} onSelect={() => setMethod("ONLINE")} title="Pay online" disabled={!preview.paymentMethods.online}>
                {preview.paymentMethods.online ? "Card, UPI or net banking. This demo store uses a test gateway; no real money is taken." : "Not available right now."}
              </PaymentOption>
            </div>
          </li>

          {/* Step 3 */}
          <li>
            <StepTitle number={3} title="Review your books" />
            <ul className="divide-y divide-rule border-y border-rule">
              {cart.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 py-3">
                  <BookCover title={item.book.title} src={item.book.coverImageUrl} sizes="sm" className="w-11 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-pine">{item.book.title}</p>
                    <p className="text-[0.82rem] text-sage">
                      {item.quantity} × {formatINR(item.book.sellingPrice)}
                    </p>
                    {item.issue && <p className="text-[0.8rem] text-danger">Not enough stock. Update your bag.</p>}
                  </div>
                  <p className="font-semibold text-pine tabular-nums">{formatINR(item.lineTotal)}</p>
                </li>
              ))}
            </ul>
          </li>
        </ol>

        <aside className="h-fit rounded-2xl bg-linen/70 p-6 lg:sticky lg:top-28">
          <h2 className="text-xl">Order summary</h2>

          {coupon ? (
            <div className="mt-4 flex items-center justify-between rounded-xl bg-success-soft px-3 py-2.5 text-sm text-success">
              <span>
                <span className="font-semibold">{coupon}</span> applied
              </span>
              <button type="button" onClick={removeCoupon} className="underline underline-offset-4">
                Remove
              </button>
            </div>
          ) : (
            <form onSubmit={applyCoupon} className="mt-4 flex gap-2">
              <label htmlFor="coupon" className="sr-only">
                Coupon code
              </label>
              <input
                id="coupon"
                value={couponInput}
                onChange={(event) => setCouponInput(event.target.value)}
                placeholder="Coupon code"
                className="h-11 min-w-0 flex-1 rounded-full border border-rule bg-white/80 px-4 text-sm uppercase outline-none placeholder:normal-case focus:border-pine"
              />
              <Button type="submit" variant="secondary" disabled={!couponInput.trim()}>
                Apply
              </Button>
            </form>
          )}

          <dl className="mt-5 space-y-2 text-[0.92rem]">
            <Row label="Subtotal" value={formatINR(preview.subtotal)} />
            {Number(preview.discountAmount) > 0 && <Row label="Discount" value={`− ${formatINR(preview.discountAmount)}`} tone="success" />}
            <Row label="Delivery" value={Number(preview.shippingAmount) === 0 ? "Free" : formatINR(preview.shippingAmount)} />
            <div className="flex justify-between border-t border-linen-deep pt-3 text-lg font-semibold text-pine">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatINR(preview.totalAmount)}</dd>
            </div>
          </dl>
          {Number(preview.shippingAmount) > 0 && <p className="mt-1 text-[0.8rem] text-sage">Free delivery on orders above {formatINR(preview.shippingPolicy.freeAbove)}.</p>}

          <Button size="lg" className="mt-6 w-full" onClick={placeOrder} loading={placing} disabled={!addressId || cart.hasIssues || addingAddress}>
            {method === "ONLINE" ? `Pay ${formatINR(preview.totalAmount)}` : "Place order"}
          </Button>
          <p className="mt-3 text-center text-[0.78rem] text-sage">You can cancel until your order is confirmed for dispatch.</p>
        </aside>
      </div>
    </div>
  );
}

function StepTitle({ number, title }: { number: number; title: string }) {
  return (
    <h2 className="mb-5 flex items-center gap-3 text-2xl">
      <span className="grid size-8 place-items-center rounded-full bg-pine font-sans text-sm font-semibold text-paper">{number}</span>
      {title}
    </h2>
  );
}

function PaymentOption({ active, onSelect, title, children, disabled }: { active: boolean; onSelect: () => void; title: string; children: React.ReactNode; disabled?: boolean }) {
  return (
    <label className={cn("rounded-2xl border p-4 transition-colors", disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer", active ? "border-pine bg-white shadow-[0_0_0_1px_var(--color-pine)]" : "border-rule hover:border-pine/40")}>
      <input type="radio" name="payment" className="sr-only" checked={active} onChange={onSelect} disabled={disabled} />
      <span className="block font-semibold text-pine">{title}</span>
      <span className="mt-1 block text-[0.86rem] text-sage">{children}</span>
    </label>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: "success" }) {
  return (
    <div className="flex justify-between">
      <dt className="text-sage">{label}</dt>
      <dd className={cn("tabular-nums", tone === "success" && "text-success")}>{value}</dd>
    </div>
  );
}
