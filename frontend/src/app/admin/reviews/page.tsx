"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminTitle, Pager, Panel } from "@/components/admin/AdminShell";
import { Stars } from "@/components/books/Price";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui/Button";
import { ErrorNote, Spinner } from "@/components/ui/States";
import { usePagedApi } from "@/hooks/useApi";
import { api, errorMessage } from "@/services/api";
import type { AdminReview, ReviewStatus } from "@/types/api";
import { cn } from "@/utils/cn";
import { formatDate } from "@/utils/format";

const TABS: { value: ReviewStatus; label: string }[] = [
  { value: "PENDING", label: "Waiting" },
  { value: "APPROVED", label: "Published" },
  { value: "REJECTED", label: "Rejected" },
];

export default function AdminReviewsPage() {
  const toast = useToast();
  const [status, setStatus] = useState<ReviewStatus>("PENDING");
  const [page, setPage] = useState(1);
  const { data, error, reload } = usePagedApi<AdminReview>(`/admin/reviews?status=${status}&limit=20&page=${page}`);
  const [busy, setBusy] = useState<string | null>(null);

  async function moderate(review: AdminReview, next: ReviewStatus) {
    setBusy(review.id);
    try {
      await api.patch(`/admin/reviews/${review.id}`, { status: next });
      toast(next === "APPROVED" ? "Review published." : next === "REJECTED" ? "Review rejected." : "Moved back to waiting.");
      reload();
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <AdminTitle title="Reviews" description="Reviews appear on the store only after you publish them." />
      <div className="mb-4 flex gap-1" role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={status === tab.value}
            onClick={() => { setStatus(tab.value); setPage(1); }}
            className={cn("rounded-full px-4 py-1.5 text-sm transition-colors", status === tab.value ? "bg-navy text-paper" : "bg-white hover:bg-linen")}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <Panel>
        {error ? (
          <div className="p-6"><ErrorNote>{error}</ErrorNote></div>
        ) : !data ? (
          <Spinner />
        ) : data.items.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate">{status === "PENDING" ? "No reviews are waiting. You're up to date." : "Nothing here yet."}</p>
        ) : (
          <>
            <ul className="divide-y divide-rule">
              {data.items.map((review) => (
                <li key={review.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <Stars value={review.rating} />
                      <Link href={`/books/${review.book.id}`} className="font-semibold text-navy hover:underline">
                        {review.book.title}
                      </Link>
                    </div>
                    <p className="mt-0.5 text-[0.78rem] text-slate">
                      {review.customer.fullName} ({review.customer.email}), {formatDate(review.createdAt)}
                    </p>
                    {review.reviewText ? <p className="mt-2 max-w-2xl text-[0.92rem] text-ink">{review.reviewText}</p> : <p className="mt-2 text-[0.85rem] text-slate italic">Rating only, no text.</p>}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {status !== "APPROVED" && (
                      <Button size="sm" onClick={() => moderate(review, "APPROVED")} disabled={busy === review.id}>
                        Publish
                      </Button>
                    )}
                    {status !== "REJECTED" && (
                      <Button size="sm" variant="danger" onClick={() => moderate(review, "REJECTED")} disabled={busy === review.id}>
                        Reject
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <Pager page={data.meta.page} totalPages={data.meta.totalPages} onPage={setPage} />
          </>
        )}
      </Panel>
    </>
  );
}
