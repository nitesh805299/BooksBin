"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { AdminTitle, Panel } from "@/components/admin/AdminShell";
import { BookCover } from "@/components/books/BookCover";
import { OrderTimeline, PaymentPill, StatusPill } from "@/components/orders/OrderBits";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui/Button";
import { ErrorNote, Spinner } from "@/components/ui/States";
import { useApi } from "@/hooks/useApi";
import { api, errorMessage } from "@/services/api";
import type { AdminOrder, OrderStatus } from "@/types/api";
import { ORDER_STATUS_LABEL, formatDateTime, formatINR } from "@/utils/format";

const ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: "Confirm order",
  PROCESSING: "Start packing",
  SHIPPED: "Mark as shipped",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Mark as delivered",
  CANCELLED: "Cancel order",
  RETURNED: "Record a return",
  REFUNDED: "Record refund",
};

export default function AdminOrderPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { data: order, setData, error } = useApi<AdminOrder>(`/admin/orders/${id}`);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<OrderStatus | null>(null);

  async function move(status: OrderStatus) {
    if (!order) return;
    if ((status === "CANCELLED" || status === "REFUNDED") && !window.confirm(`${ACTION_LABEL[status]} for ${order.orderNumber}? This cannot be undone.`)) return;
    setBusy(status);
    try {
      setData(await api.patch<AdminOrder>(`/admin/orders/${order.id}/status`, { status, note: note || null }));
      setNote("");
      toast(`Order is now ${ORDER_STATUS_LABEL[status].toLowerCase()}.`);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(null);
    }
  }

  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!order) return <Spinner />;

  const unpaidOnline = order.paymentMethod === "ONLINE" && order.paymentStatus !== "SUCCESS";

  return (
    <>
      <Link href="/admin/orders" className="text-sm text-slate hover:text-navy hover:underline">
        All orders
      </Link>
      <AdminTitle title={`Order ${order.orderNumber}`} description={`Placed ${formatDateTime(order.placedAt)}`} />

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Panel className="p-5">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <StatusPill status={order.status} />
              <PaymentPill status={order.paymentStatus} />
              <span className="text-sm text-slate">{order.paymentMethod === "COD" ? "Cash on delivery" : "Online payment"}</span>
            </div>
            <OrderTimeline status={order.status} history={order.statusHistory} />

            {order.allowedNextStatuses.length > 0 ? (
              <div className="mt-6 border-t border-rule pt-5">
                <label htmlFor="note" className="text-sm font-medium text-navy">
                  Note for the history (optional)
                </label>
                <input id="note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="e.g. Courier: Delhivery, AWB 1234" className="mt-1.5 h-10 w-full rounded-xl border border-rule px-3 text-sm outline-none focus:border-navy" />
                <div className="mt-3 flex flex-wrap gap-2">
                  {order.allowedNextStatuses.map((status) => (
                    <Button
                      key={status}
                      variant={status === "CANCELLED" || status === "REFUNDED" ? "danger" : "primary"}
                      size="sm"
                      onClick={() => move(status)}
                      loading={busy === status}
                      disabled={busy !== null || (status === "CONFIRMED" && unpaidOnline)}
                    >
                      {ACTION_LABEL[status] ?? ORDER_STATUS_LABEL[status]}
                    </Button>
                  ))}
                </div>
                {unpaidOnline && order.allowedNextStatuses.includes("CONFIRMED") && <p className="mt-2 text-[0.8rem] text-gilt">Waiting for the customer to pay online. It can be confirmed only after the gateway reports success.</p>}
              </div>
            ) : (
              <p className="mt-6 border-t border-rule pt-5 text-sm text-slate">This order is closed. No further changes are possible.</p>
            )}
          </Panel>

          <Panel className="p-5">
            <h2 className="font-sans text-base font-semibold text-navy">Books</h2>
            <ul className="mt-3 divide-y divide-rule">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-3 text-sm">
                  <BookCover title={item.title} src={item.coverImageUrl} sizes="sm" className="w-9 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink">{item.title}</p>
                    <p className="text-[0.78rem] text-slate">{item.isbn ? `ISBN ${item.isbn}` : "No ISBN"}</p>
                  </div>
                  <span className="text-slate tabular-nums">
                    {item.quantity} × {formatINR(item.unitPrice)}
                  </span>
                  <span className="w-20 text-right font-semibold tabular-nums">{formatINR(item.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 ml-auto max-w-xs space-y-1 border-t border-rule pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-slate">Subtotal</dt><dd className="tabular-nums">{formatINR(order.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate">Discount</dt><dd className="tabular-nums">− {formatINR(order.discountAmount)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate">Delivery</dt><dd className="tabular-nums">{formatINR(order.shippingAmount)}</dd></div>
              <div className="flex justify-between font-semibold text-navy"><dt>Total</dt><dd className="tabular-nums">{formatINR(order.totalAmount)}</dd></div>
            </dl>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel className="p-5 text-sm">
            <h2 className="font-sans text-base font-semibold text-navy">Customer</h2>
            <p className="mt-2 font-medium">{order.customer.fullName}</p>
            <p className="text-slate">{order.customer.email}</p>
            {order.customer.phone && <p className="text-slate">{order.customer.phone}</p>}
          </Panel>
          <Panel className="p-5 text-sm leading-relaxed">
            <h2 className="font-sans text-base font-semibold text-navy">Ship to</h2>
            <p className="mt-2">
              <span className="font-medium">{order.shippingRecipient}</span>
              <br />
              {order.shippingAddress.addressLine1}
              {order.shippingAddress.addressLine2 ? `, ${order.shippingAddress.addressLine2}` : ""}
              <br />
              {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}
              <br />
              {order.shippingPhone}
            </p>
          </Panel>
          <Panel className="p-5 text-sm">
            <h2 className="font-sans text-base font-semibold text-navy">History</h2>
            <ol className="mt-3 space-y-3">
              {[...order.statusHistory].reverse().map((entry, index) => (
                <li key={index}>
                  <p className="font-medium">{ORDER_STATUS_LABEL[entry.newStatus]}</p>
                  <p className="text-[0.78rem] text-slate">{formatDateTime(entry.at)}</p>
                  {entry.note && <p className="text-[0.82rem] text-ink/80">{entry.note}</p>}
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}
