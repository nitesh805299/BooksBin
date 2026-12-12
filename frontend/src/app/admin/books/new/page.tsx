"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminTitle, Panel } from "@/components/admin/AdminShell";
import { BookForm } from "@/components/admin/BookForm";
import { useToast } from "@/components/providers/ToastProvider";
import { Spinner } from "@/components/ui/States";
import { useApi } from "@/hooks/useApi";
import type { Category } from "@/types/api";

export default function NewBookPage() {
  const router = useRouter();
  const toast = useToast();
  const { data: categories } = useApi<Category[]>("/admin/categories");

  return (
    <>
      <Link href="/admin/books" className="text-sm text-slate hover:text-navy hover:underline">
        Books and stock
      </Link>
      <AdminTitle title="Add a book" description="Saved as a draft unless you choose Published." />
      <Panel className="p-6">
        {!categories ? (
          <Spinner />
        ) : (
          <BookForm
            categories={categories}
            onSaved={(book) => {
              toast(`Added ${book.title}.`);
              router.push(`/admin/books/${book.id}`);
            }}
          />
        )}
      </Panel>
    </>
  );
}
