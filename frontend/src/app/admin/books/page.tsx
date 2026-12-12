"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AdminTitle, Pager, Panel, SearchBox, Table } from "@/components/admin/AdminShell";
import { BookCover } from "@/components/books/BookCover";
import { ButtonLink } from "@/components/ui/Button";
import { ErrorNote, Spinner } from "@/components/ui/States";
import { useApi, useDebounced, usePagedApi } from "@/hooks/useApi";
import type { AdminBook, BookStatus, Category } from "@/types/api";
import { cn } from "@/utils/cn";
import { formatINR } from "@/utils/format";

const STATUS_STYLE: Record<BookStatus, string> = {
  ACTIVE: "bg-success-soft text-success",
  DRAFT: "bg-linen text-navy",
  ARCHIVED: "bg-[#ececec] text-slate",
};
const STATUS_LABEL: Record<BookStatus, string> = { ACTIVE: "Published", DRAFT: "Draft", ARCHIVED: "Archived" };

export default function AdminBooksPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <Books />
    </Suspense>
  );
}

function Books() {
  const initialCategory = useSearchParams().get("categoryId") ?? "";
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<BookStatus | "">("");
  const [categoryId, setCategoryId] = useState(initialCategory);
  const term = useDebounced(search);
  const categories = useApi<Category[]>("/admin/categories");
  const { data, error } = usePagedApi<AdminBook>(
    `/admin/books?limit=25&page=${page}${term ? `&search=${encodeURIComponent(term)}` : ""}${status ? `&status=${status}` : ""}${categoryId ? `&categoryId=${categoryId}` : ""}`,
  );

  return (
    <>
      <AdminTitle title="Books and stock" description="Add, edit, publish or archive books, and adjust stock." actions={<ButtonLink href="/admin/books/new">Add a book</ButtonLink>} />

      <div className="mb-4 flex flex-wrap gap-2">
        <SearchBox value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Title, author or ISBN-13" />
        <select value={status} onChange={(event) => { setStatus(event.target.value as BookStatus | ""); setPage(1); }} className="h-10 rounded-full border border-rule bg-white px-4 text-sm" aria-label="Filter by status">
          <option value="">Any status</option>
          <option value="ACTIVE">Published</option>
          <option value="DRAFT">Draft</option>
          <option value="ARCHIVED">Archived</option>
        </select>
        <select value={categoryId} onChange={(event) => { setCategoryId(event.target.value); setPage(1); }} className="h-10 rounded-full border border-rule bg-white px-4 text-sm" aria-label="Filter by category">
          <option value="">All categories</option>
          {categories.data?.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </div>

      <Panel>
        {error ? (
          <div className="p-6"><ErrorNote>{error}</ErrorNote></div>
        ) : !data ? (
          <Spinner />
        ) : data.items.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate">No books match these filters.</p>
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <th>Book</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th className="text-right">Price</th>
                  <th className="text-right">On hand</th>
                  <th className="text-right">Reserved</th>
                  <th className="text-right">Available</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((book) => (
                  <tr key={book.id}>
                    <td>
                      <Link href={`/admin/books/${book.id}`} className="flex items-center gap-3">
                        <BookCover title={book.title} src={book.coverImageUrl} sizes="sm" className="w-8 shrink-0" />
                        <span className="min-w-0">
                          <span className="block max-w-[18rem] truncate font-medium text-navy hover:underline">{book.title}</span>
                          <span className="block max-w-[18rem] truncate text-[0.78rem] text-slate">{book.authorName}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="text-slate">{book.category.name}</td>
                    <td>
                      <span className={cn("rounded-full px-2 py-0.5 text-[0.75rem] font-semibold", STATUS_STYLE[book.status])}>{STATUS_LABEL[book.status]}</span>
                    </td>
                    <td className="text-right tabular-nums">{formatINR(book.sellingPrice)}</td>
                    <td className="text-right tabular-nums">{book.quantityOnHand}</td>
                    <td className="text-right text-slate tabular-nums">{book.quantityReserved}</td>
                    <td className={cn("text-right font-semibold tabular-nums", book.availableStock === 0 ? "text-danger" : book.lowStock ? "text-gilt" : "")}>{book.availableStock}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pager page={data.meta.page} totalPages={data.meta.totalPages} onPage={setPage} />
          </>
        )}
      </Panel>
      {data && <p className="mt-3 text-[0.8rem] text-slate">{data.meta.total} books. Available = on hand minus copies reserved for orders not yet confirmed.</p>}
    </>
  );
}
