"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { BookCover } from "@/components/books/BookCover";
import { OrderTimeline, PaymentPill, StatusPill } from "@/components/orders/OrderBits";
import { useToast } from "@/components/providers/ToastProvider";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ErrorNote, Spinner } from "@/components/ui/States";
import { api, errorMessage } from "@/services/api";
import type { Order } from "@/types/api";
import { formatDate, formatINR } from "@/utils/format";

export default function OrderPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <OrderView />
    </Suspense>
  );
}

function OrderView() {
  const { id } = useParams<{ id: string }>();
  const placed = useSearchParams().get("placed") === "1";
  const toast = useToast();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    api
      .get<Order>(`/orders/${id}`)
      .then(setOrder)
      .catch((err) => setError(errorMessage(err)));
  }, [id]);

  async function cancel() {
    if (!order || !window.confirm(`Cancel order ${order.orderNumber}? This cannot be undone.`)) return;
    setCancelling(true);
    try {
      setOrder(await api.post<Order>(`/orders/${order.id}/cancel`));
      toast("Order cancelled.", "info");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setCancelling(false);
    }
  }

  if (error) return <ErrorNote title="We could not find this order." action={<ButtonLink href="/account/orders" variant="secondary">All orders</ButtonLink>}>{error}</ErrorNote>;
  if (!order) return <Spinner />;

  return (
    <div>
      {placed && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-10 rounded-2xl bg-pine px-6 py-6 text-paper sm:px-8">
          <h2 className="text-2xl text-paper">Thank you. Your order is in.</h2>
          <p className="mt-1 text-paper/75">
            Order <span className="font-semibold text-paper">{order.orderNumber}</span>.{" "}
            {order.paymentMethod === "COD"
              ? `Keep ${formatINR(order.totalAmount)} ready for the delivery person.`
              : order.paymentStatus === "SUCCESS"
                ? "Your payment was received."
                : "Your payment has not gone through yet."}
          </p>
        </motion.div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/account/orders" className="text-sm text-sage hover:text-pine hover:underline">
            All orders
          </Link>
          <h1 className="mt-1 text-[2rem]">Order {order.orderNumber}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-sage">
            Placed {formatDate(order.placedAt)}
            <StatusPill status={order.status} />
            <PaymentPill status={order.paymentStatus} />
          </p>
        </div>
        <div className="flex gap-2">
          {order.canPay && <ButtonLink href={`/checkout/pay/${order.id}`}>Complete payment</ButtonLink>}
          {order.canCancel && (
            <Button variant="danger" onClick={cancel} loading={cancelling}>
              Cancel order
            </Button>
          )}
        </div>
      </div>

      <section className="mt-10" aria-label="Delivery progress">
        <OrderTimeline status={order.status} history={order.statusHistory} />
      </section>

      <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_18rem]">
        <section aria-labelledby="items">
          <h2 id="items" className="text-xl">
            Books
          </h2>
          <ul className="mt-3 divide-y divide-rule border-y border-rule">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-center gap-4 py-4">
                <Link href={`/books/${item.bookId}`} className="w-12 shrink-0">
                  <BookCover title={item.title} src={item.coverImageUrl} sizes="sm" />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link href={`/books/${item.bookId}`} className="line-clamp-1 font-serif text-[1.02rem] text-pine hover:underline">
                    {item.title}
                  </Link>
                  <p className="text-[0.82rem] text-sage">
                    {item.quantity} × {formatINR(item.unitPrice)}
                  </p>
                </div>
                <p className="font-semibold text-pine tabular-nums">{formatINR(item.lineTotal)}</p>
              </li>
            ))}
          </ul>
        </section>

        <aside className="space-y-8">
          <section>
            <h2 className="text-xl">Payment</h2>
            <dl className="mt-3 space-y-1.5 text-[0.9rem]">
              <Line label="Subtotal" value={formatINR(order.subtotal)} />
              {Number(order.discountAmount) > 0 && <Line label="Discount" value={`− ${formatINR(order.discountAmount)}`} />}
              <Line label="Delivery" value={Number(order.shippingAmount) === 0 ? "Free" : formatINR(order.shippingAmount)} />
              <div className="flex justify-between border-t border-rule pt-2 font-semibold text-pine">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatINR(order.totalAmount)}</dd>
              </div>
              <Line label="Method" value={order.paymentMethod === "COD" ? "Cash on delivery" : "Online"} />
            </dl>
          </section>
          <section>
            <h2 className="text-xl">Delivering to</h2>
            <p className="mt-3 text-[0.9rem] leading-relaxed text-sage">
              <span className="font-semibold text-pine">{order.shippingRecipient}</span>
              <br />
              {order.shippingAddress.addressLine1}
              {order.shippingAddress.addressLine2 ? `, ${order.shippingAddress.addressLine2}` : ""}
              <br />
              {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}
              <br />
              {order.shippingPhone}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-sage">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
