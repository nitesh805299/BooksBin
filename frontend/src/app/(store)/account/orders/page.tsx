"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookCover } from "@/components/books/BookCover";
import { PaymentPill, StatusPill } from "@/components/orders/OrderBits";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState, ErrorNote, Spinner } from "@/components/ui/States";
import { api, errorMessage } from "@/services/api";
import type { Order, PaginationMeta } from "@/types/api";
import { formatDate, formatINR, plural } from "@/utils/format";

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    api
      .getPage<Order>("/orders?limit=10")
      .then(({ data, meta: pageMeta }) => {
        setOrders(data);
        setMeta(pageMeta);
      })
      .catch((err) => setError(errorMessage(err)));
  }, []);

  async function loadMore() {
    if (!meta) return;
    setLoadingMore(true);
    const next = await api.getPage<Order>(`/orders?limit=10&page=${meta.page + 1}`);
    setOrders((list) => [...(list ?? []), ...next.data]);
    setMeta(next.meta);
    setLoadingMore(false);
  }

  return (
    <div>
      <h1 className="text-[2.2rem]">Your orders</h1>
      <div className="mt-8">
        {error ? (
          <ErrorNote>{error}</ErrorNote>
        ) : !orders ? (
          <Spinner />
        ) : orders.length === 0 ? (
          <EmptyState title="No orders yet" action={<ButtonLink href="/shop">Browse the shop</ButtonLink>}>
            When you place an order it will show up here, with its delivery status.
          </EmptyState>
        ) : (
          <ul className="space-y-4">
            {orders.map((order) => (
              <li key={order.id}>
                <Link href={`/account/orders/${order.id}`} className="group flex flex-col gap-4 rounded-2xl border border-rule p-5 transition-colors hover:border-navy/35 hover:bg-white/50 sm:flex-row sm:items-center">
                  <div className="flex -space-x-5">
                    {order.items.slice(0, 3).map((item) => (
                      <BookCover key={item.id} title={item.title} src={item.coverImageUrl} sizes="sm" className="w-12 ring-2 ring-paper" />
                    ))}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill status={order.status} />
                      <PaymentPill status={order.paymentStatus} />
                    </div>
                    <p className="mt-1.5 truncate font-serif text-[1.05rem] text-navy">
                      {order.items[0]?.title}
                      {order.items.length > 1 && <span className="font-sans text-sm text-slate"> and {plural(order.items.length - 1, "more book")}</span>}
                    </p>
                    <p className="text-[0.82rem] text-slate">
                      {order.orderNumber}, placed {formatDate(order.placedAt)}
                    </p>
                  </div>
                  <p className="font-semibold text-navy tabular-nums">{formatINR(order.totalAmount)}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {meta && meta.page < meta.totalPages && (
          <div className="mt-8 flex justify-center">
            <Button variant="secondary" onClick={loadMore} loading={loadingMore}>
              Show older orders
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
