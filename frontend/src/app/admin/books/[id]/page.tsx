"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { AdminTitle, Panel } from "@/components/admin/AdminShell";
import { BookForm } from "@/components/admin/BookForm";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui/Button";
import { ErrorNote, Spinner } from "@/components/ui/States";
import { useApi } from "@/hooks/useApi";
import { ApiError, api, errorMessage } from "@/services/api";
import type { AdminBook, Category, InventoryMovement } from "@/types/api";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/format";

const MOVEMENT_LABEL: Record<InventoryMovement["movementType"], string> = {
  RECEIPT: "Received",
  SALE: "Sold",
  RETURN: "Returned to stock",
  ADJUSTMENT: "Adjustment",
  RESERVATION_RELEASE: "Reservation released",
};

export default function EditBookPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const book = useApi<AdminBook>(`/admin/books/${id}`);
  const categories = useApi<Category[]>("/admin/categories");
  const movements = useApi<InventoryMovement[]>(`/admin/inventory/${id}/movements`);

  if (book.error) return <ErrorNote>{book.error}</ErrorNote>;
  if (!book.data || !categories.data) return <Spinner />;

  return (
    <>
      <Link href="/admin/books" className="text-sm text-slate hover:text-navy hover:underline">
        Books and stock
      </Link>
      <AdminTitle
        title={book.data.title}
        description={`${book.data.authorName}. Last updated ${formatDateTime(book.data.updatedAt)}.`}
        actions={
          book.data.status === "ACTIVE" ? (
            <Link href={`/books/${book.data.id}`} className="text-sm font-semibold text-navy underline underline-offset-4">
              View in store
            </Link>
          ) : undefined
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <Panel className="p-6">
          <BookForm
            key={book.data.updatedAt}
            book={book.data}
            categories={categories.data}
            onSaved={(saved) => {
              book.setData(saved);
              toast("Changes saved.");
            }}
          />
        </Panel>

        <div className="space-y-6">
          <StockPanel
            book={book.data}
            onAdjusted={(updated) => {
              book.setData(updated);
              movements.reload();
            }}
          />
          <Panel className="p-5">
            <h2 className="font-sans text-base font-semibold text-navy">Stock history</h2>
            {!movements.data ? (
              <Spinner />
            ) : movements.data.length === 0 ? (
              <p className="mt-3 text-sm text-slate">No stock movements yet.</p>
            ) : (
              <ol className="mt-3 divide-y divide-rule text-sm">
                {movements.data.map((movement) => (
                  <li key={movement.id} className="py-2.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-medium">{MOVEMENT_LABEL[movement.movementType]}</span>
                      <span className={cn("font-semibold tabular-nums", movement.quantityChange > 0 ? "text-success" : "text-danger")}>
                        {movement.quantityChange > 0 ? `+${movement.quantityChange}` : movement.quantityChange}
                      </span>
                    </div>
                    {movement.note && <p className="text-[0.8rem] text-ink/75">{movement.note}</p>}
                    <p className="text-[0.75rem] text-slate">
                      {formatDateTime(movement.createdAt)}, {movement.actorName}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

function StockPanel({ book, onAdjusted }: { book: AdminBook; onAdjusted: (book: AdminBook) => void }) {
  const toast = useToast();
  const [type, setType] = useState<"RECEIPT" | "ADJUSTMENT" | "RETURN">("RECEIPT");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const updated = await api.patch<AdminBook>(`/admin/inventory/${book.id}`, { movementType: type, quantityChange: Number(quantity), note });
      onAdjusted(updated);
      setQuantity("");
      setNote("");
      toast("Stock updated.");
    } catch (error) {
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      toast(errorMessage(error), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel className="p-5">
      <h2 className="font-sans text-base font-semibold text-navy">Stock</h2>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[
          ["On hand", book.quantityOnHand],
          ["Reserved", book.quantityReserved],
          ["Available", book.availableStock],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-paper px-2 py-2.5">
            <dt className="text-[0.75rem] text-slate">{label}</dt>
            <dd className="font-serif text-2xl text-navy tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <form onSubmit={submit} className="mt-5 space-y-3 border-t border-rule pt-4" noValidate>
        <div className="grid grid-cols-2 gap-2">
          <select value={type} onChange={(event) => setType(event.target.value as typeof type)} className="h-10 rounded-xl border border-rule px-3 text-sm" aria-label="Type of change">
            <option value="RECEIPT">Received copies</option>
            <option value="RETURN">Customer return</option>
            <option value="ADJUSTMENT">Correction</option>
          </select>
          <input
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            type="number"
            placeholder={type === "ADJUSTMENT" ? "e.g. -2" : "Copies"}
            aria-label="Number of copies"
            className={cn("h-10 rounded-xl border px-3 text-sm", errors.quantityChange ? "border-danger" : "border-rule")}
          />
        </div>
        <input value={note} onChange={(event) => setNote(event.target.value)} placeholder={type === "ADJUSTMENT" ? "Reason (required)" : "Note (optional)"} aria-label="Reason" className={cn("h-10 w-full rounded-xl border px-3 text-sm", errors.note ? "border-danger" : "border-rule")} />
        {(errors.quantityChange || errors.note) && <p className="text-[0.8rem] text-danger">{errors.quantityChange ?? errors.note}</p>}
        <Button type="submit" size="sm" loading={saving} disabled={!quantity}>
          Update stock
        </Button>
        <p className="text-[0.75rem] text-slate">Every change is logged with your name. Stock cannot drop below reserved copies.</p>
      </form>
    </Panel>
  );
}
