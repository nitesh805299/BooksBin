"use client";

/**
 * Book add / edit form. Edit mein poora form bheja jaata hai (backend PUT poora record leta hai).
 */
import { useState } from "react";
import { BookCover } from "@/components/books/BookCover";
import { Button } from "@/components/ui/Button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";
import { ApiError, api } from "@/services/api";
import type { AdminBook, Category } from "@/types/api";

export function BookForm({ book, categories, onSaved }: { book?: AdminBook; categories: Category[]; onSaved: (book: AdminBook) => void }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [cover, setCover] = useState(book?.coverImageUrl ?? "");
  const [title, setTitle] = useState(book?.title ?? "");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setFormError(null);
    setSaving(true);
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    const body: Record<string, unknown> = {
      categoryId: text("categoryId"),
      title: text("title"),
      subtitle: text("subtitle"),
      authorName: text("authorName"),
      publisher: text("publisher"),
      isbn10: text("isbn10"),
      isbn13: text("isbn13"),
      language: text("language"),
      description: text("description"),
      coverImageUrl: text("coverImageUrl"),
      mrp: text("mrp"),
      sellingPrice: text("sellingPrice"),
      status: text("status"),
      reorderLevel: text("reorderLevel"),
    };
    if (!book) body.initialStock = text("initialStock");

    try {
      const saved = book ? await api.put<AdminBook>(`/admin/books/${book.id}`, body) : await api.post<AdminBook>("/admin/books", body);
      onSaved(saved);
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
        setErrors(error.fieldErrors);
        setFormError("Check the highlighted fields.");
      } else {
        setFormError(error instanceof ApiError ? error.message : "Could not save the book.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-8 lg:grid-cols-[1fr_12rem]">
      <div className="grid gap-4 sm:grid-cols-2">
        {formError && <p className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger sm:col-span-2">{formError}</p>}
        <TextField label="Title" name="title" defaultValue={book?.title} onChange={(event) => setTitle(event.target.value)} error={errors.title} wrapperClassName="sm:col-span-2" />
        <TextField label="Subtitle" name="subtitle" defaultValue={book?.subtitle ?? ""} error={errors.subtitle} wrapperClassName="sm:col-span-2" />
        <TextField label="Author" name="authorName" defaultValue={book?.authorName} error={errors.authorName} />
        <SelectField label="Category" name="categoryId" defaultValue={book?.category.id ?? ""} error={errors.categoryId}>
          <option value="" disabled>
            Choose a category
          </option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </SelectField>
        <TextField label="MRP (₹)" name="mrp" inputMode="decimal" defaultValue={book ? Number(book.mrp) : ""} error={errors.mrp} />
        <TextField label="Selling price (₹)" name="sellingPrice" inputMode="decimal" defaultValue={book ? Number(book.sellingPrice) : ""} error={errors.sellingPrice} hint="Cannot be more than MRP." />
        <TextField label="Publisher" name="publisher" defaultValue={book?.publisher ?? ""} error={errors.publisher} />
        <TextField label="Language" name="language" defaultValue={book?.language ?? "English"} error={errors.language} />
        <TextField label="ISBN-13" name="isbn13" inputMode="numeric" defaultValue={book?.isbn13 ?? ""} error={errors.isbn13} />
        <TextField label="ISBN-10" name="isbn10" defaultValue={book?.isbn10 ?? ""} error={errors.isbn10} />
        <TextField label="Cover image URL" name="coverImageUrl" type="url" value={cover} onChange={(event) => setCover(event.target.value)} error={errors.coverImageUrl} wrapperClassName="sm:col-span-2" hint="Use only images you have the right to show." />
        <TextAreaField label="Description" name="description" defaultValue={book?.description ?? ""} error={errors.description} wrapperClassName="sm:col-span-2" rows={7} />
        <SelectField label="Status" name="status" defaultValue={book?.status ?? "DRAFT"} error={errors.status}>
          <option value="DRAFT">Draft (hidden from customers)</option>
          <option value="ACTIVE">Published</option>
          <option value="ARCHIVED">Archived</option>
        </SelectField>
        <TextField label="Low-stock alert at" name="reorderLevel" type="number" min={0} defaultValue={book?.reorderLevel ?? 2} error={errors.reorderLevel} />
        {!book && <TextField label="Opening stock (copies)" name="initialStock" type="number" min={0} defaultValue={0} error={errors.initialStock} hint="Counted copies you physically have." />}
        <div className="sm:col-span-2">
          <Button type="submit" loading={saving}>
            {book ? "Save changes" : "Add book"}
          </Button>
        </div>
      </div>
      <div className="hidden lg:block">
        <p className="mb-2 text-sm font-medium text-navy">Cover preview</p>
        <BookCover key={cover} title={title || "Untitled"} src={cover || null} sizes="md" />
      </div>
    </form>
  );
}
