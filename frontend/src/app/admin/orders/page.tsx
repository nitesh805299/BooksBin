"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AdminTitle, Pager, Panel, SearchBox, Table } from "@/components/admin/AdminShell";
import { PaymentPill, StatusPill } from "@/components/orders/OrderBits";
import { ErrorNote, Spinner } from "@/components/ui/States";
import { useDebounced, usePagedApi } from "@/hooks/useApi";
import type { AdminOrder, OrderStatus } from "@/types/api";
import { cn } from "@/utils/cn";
import { ORDER_STATUS_LABEL, formatDate, formatINR } from "@/utils/format";

const FILTERS: (OrderStatus | "")[] = ["", "PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "RETURNED", "REFUNDED"];

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <Orders />
    </Suspense>
  );
}

function Orders() {
  const router = useRouter();
  const params = useSearchParams();
  const status = params.get("status") ?? "";
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const term = useDebounced(search);
  const { data, error } = usePagedApi<AdminOrder>(`/admin/orders?limit=20&page=${page}${status ? `&status=${status}` : ""}${term ? `&search=${encodeURIComponent(term)}` : ""}`);

  return (
    <>
      <AdminTitle title="Orders" description="Move each order to its next step. Every change is recorded in the order's history." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchBox value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Order number, name or email" />
        <div className="scrollbar-none flex gap-1 overflow-x-auto">
          {FILTERS.map((value) => (
            <button
              key={value || "all"}
              type="button"
              onClick={() => {
                setPage(1);
                router.replace(value ? `/admin/orders?status=${value}` : "/admin/orders");
              }}
              className={cn("rounded-full px-3 py-1.5 text-[0.8rem] whitespace-nowrap transition-colors", status === value ? "bg-navy text-paper" : "bg-white text-ink hover:bg-linen")}
            >
              {value ? ORDER_STATUS_LABEL[value] : "All"}
            </button>
          ))}
        </div>
      </div>
      <Panel>
        {error ? (
          <div className="p-6"><ErrorNote>{error}</ErrorNote></div>
        ) : !data ? (
          <Spinner />
        ) : data.items.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate">No orders match this filter.</p>
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Placed</th>
                  <th>Books</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link href={`/admin/orders/${order.id}`} className="font-semibold text-navy hover:underline">
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td>
                      {order.customer.fullName}
                      <span className="block text-[0.78rem] text-slate">{order.shippingAddress.city}</span>
                    </td>
                    <td className="text-slate">{formatDate(order.placedAt)}</td>
                    <td className="tabular-nums">{order.itemCount}</td>
                    <td><StatusPill status={order.status} /></td>
                    <td>
                      <span className="block text-[0.78rem] text-slate">{order.paymentMethod === "COD" ? "COD" : "Online"}</span>
                      <PaymentPill status={order.paymentStatus} />
                    </td>
                    <td className="text-right font-semibold tabular-nums">{formatINR(order.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pager page={data.meta.page} totalPages={data.meta.totalPages} onPage={setPage} />
          </>
        )}
      </Panel>
    </>
  );
}
