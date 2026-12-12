"use client";

import Link from "next/link";
import { AdminTitle, Panel, Table } from "@/components/admin/AdminShell";
import { PaymentPill, StatusPill } from "@/components/orders/OrderBits";
import { ErrorNote, Spinner } from "@/components/ui/States";
import { useApi } from "@/hooks/useApi";
import type { Dashboard, OrderStatus } from "@/types/api";
import { ORDER_STATUS_LABEL, formatDate, formatINR } from "@/utils/format";

const PIPELINE: OrderStatus[] = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"];

export default function AdminOverview() {
  const { data, error } = useApi<Dashboard>("/admin/dashboard");
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!data) return <Spinner />;

  const needsAction = data.ordersByStatus.PENDING + data.ordersByStatus.CONFIRMED + data.ordersByStatus.PROCESSING;

  return (
    <>
      <AdminTitle title="Overview" description="Live figures from the store database. Sales count only verified payments." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Sales received" value={formatINR(data.totals.sales)} />
        <Stat label="Orders" value={String(data.totals.orders)} note={needsAction > 0 ? `${needsAction} need action` : "All caught up"} href="/admin/orders" />
        <Stat label="Customers" value={String(data.totals.customers)} href="/admin/customers" />
        <Stat label="Books" value={String(data.totals.books)} note={`${data.totals.publishedBooks} published`} href="/admin/books" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel className="p-5">
          <h2 className="font-sans text-base font-semibold text-navy">Orders by status</h2>
          <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PIPELINE.map((status) => (
              <li key={status}>
                <Link href={`/admin/orders?status=${status}`} className="block rounded-xl bg-paper px-3 py-2.5 transition-colors hover:bg-linen">
                  <span className="block font-serif text-2xl text-navy tabular-nums">{data.ordersByStatus[status]}</span>
                  <span className="text-[0.78rem] text-slate">{ORDER_STATUS_LABEL[status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel className="p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-sans text-base font-semibold text-navy">Stock alerts</h2>
            <span className="text-[0.8rem] text-slate">
              {data.stock.outOfStock} out, {data.stock.lowStock} low
            </span>
          </div>
          {data.lowStockBooks.length === 0 ? (
            <p className="mt-4 text-sm text-slate">Every published book is above its reorder level.</p>
          ) : (
            <ul className="mt-3 divide-y divide-rule">
              {data.lowStockBooks.map((book) => (
                <li key={book.bookId} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <Link href={`/admin/books/${book.bookId}`} className="min-w-0 truncate text-ink hover:text-navy hover:underline">
                    {book.title}
                  </Link>
                  <span className={book.availableStock === 0 ? "shrink-0 font-semibold text-danger" : "shrink-0 font-semibold text-gilt"}>{book.availableStock === 0 ? "Out" : `${book.availableStock} left`}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel className="mt-6">
        <div className="flex items-baseline justify-between px-5 pt-5 pb-3">
          <h2 className="font-sans text-base font-semibold text-navy">Recent orders</h2>
          <Link href="/admin/orders" className="text-sm font-semibold text-navy underline underline-offset-4">
            All orders
          </Link>
        </div>
        <Table>
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Placed</th>
              <th>Status</th>
              <th>Payment</th>
              <th className="text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {data.recentOrders.map((order) => (
              <tr key={order.id}>
                <td>
                  <Link href={`/admin/orders/${order.id}`} className="font-semibold text-navy hover:underline">
                    {order.orderNumber}
                  </Link>
                </td>
                <td>{order.customer.fullName}</td>
                <td className="text-slate">{formatDate(order.placedAt)}</td>
                <td>
                  <StatusPill status={order.status} />
                </td>
                <td>
                  <PaymentPill status={order.paymentStatus} />
                </td>
                <td className="text-right font-semibold tabular-nums">{formatINR(order.totalAmount)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Panel>
    </>
  );
}

function Stat({ label, value, note, href }: { label: string; value: string; note?: string; href?: string }) {
  const body = (
    <>
      <span className="text-[0.82rem] text-slate">{label}</span>
      <span className="mt-1 block font-serif text-[2rem] leading-tight text-navy tabular-nums">{value}</span>
      {note && <span className="text-[0.8rem] text-slate">{note}</span>}
    </>
  );
  return href ? (
    <Link href={href} className="block rounded-2xl border border-rule bg-white p-5 transition-colors hover:border-navy/30">
      {body}
    </Link>
  ) : (
    <div className="rounded-2xl border border-rule bg-white p-5">{body}</div>
  );
}
