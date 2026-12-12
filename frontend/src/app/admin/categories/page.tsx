"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminTitle, Panel, Table } from "@/components/admin/AdminShell";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { ErrorNote, Spinner } from "@/components/ui/States";
import { useApi } from "@/hooks/useApi";
import { ApiError, api, errorMessage } from "@/services/api";
import type { Category } from "@/types/api";

export default function AdminCategoriesPage() {
  const toast = useToast();
  const { data, error, reload } = useApi<Category[]>("/admin/categories");
  const [editing, setEditing] = useState<string | "new" | null>(null);

  async function toggle(category: Category) {
    try {
      await api.put(`/admin/categories/${category.id}`, {
        name: category.name,
        description: category.description,
        displayOrder: category.displayOrder,
        isActive: !category.isActive,
      });
      toast(category.isActive ? `${category.name} hidden from the store.` : `${category.name} is visible again.`);
      reload();
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  return (
    <>
      <AdminTitle title="Categories" description="Shelves customers browse by. Hidden categories also hide their books." actions={editing === null && <Button onClick={() => setEditing("new")}>Add a category</Button>} />
      {editing === "new" && (
        <Panel className="mb-6 p-5">
          <CategoryForm onDone={() => { setEditing(null); reload(); }} onCancel={() => setEditing(null)} />
        </Panel>
      )}
      <Panel>
        {error ? (
          <div className="p-6"><ErrorNote>{error}</ErrorNote></div>
        ) : !data ? (
          <Spinner />
        ) : (
          <Table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Name</th>
                <th className="text-right">Published books</th>
                <th>Visible</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((category) =>
                editing === category.id ? (
                  <tr key={category.id}>
                    <td colSpan={5}>
                      <CategoryForm category={category} onDone={() => { setEditing(null); reload(); }} onCancel={() => setEditing(null)} />
                    </td>
                  </tr>
                ) : (
                  <tr key={category.id}>
                    <td className="text-slate tabular-nums">{category.displayOrder}</td>
                    <td>
                      <span className="font-medium text-navy">{category.name}</span>
                      {category.description && <span className="block max-w-md truncate text-[0.78rem] text-slate">{category.description}</span>}
                    </td>
                    <td className="text-right tabular-nums">
                      <Link href={`/admin/books?categoryId=${category.id}`} className="hover:underline">
                        {category.bookCount}
                      </Link>
                    </td>
                    <td>
                      <button type="button" onClick={() => toggle(category)} className={category.isActive ? "text-success" : "text-slate"}>
                        {category.isActive ? "Visible" : "Hidden"}
                      </button>
                    </td>
                    <td className="text-right">
                      <button type="button" onClick={() => setEditing(category.id)} className="font-semibold text-navy underline underline-offset-4">
                        Edit
                      </button>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </Table>
        )}
      </Panel>
    </>
  );
}

function CategoryForm({ category, onDone, onCancel }: { category?: Category; onDone: () => void; onCancel: () => void }) {
  const toast = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      name: form.get("name"),
      description: form.get("description"),
      displayOrder: form.get("displayOrder"),
      isActive: category?.isActive ?? true,
    };
    setSaving(true);
    setErrors({});
    try {
      if (category) await api.put(`/admin/categories/${category.id}`, body);
      else await api.post("/admin/categories", body);
      toast(category ? "Category saved." : "Category added.");
      onDone();
    } catch (error) {
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      toast(errorMessage(error), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 py-2 sm:grid-cols-[1fr_2fr_7rem]" noValidate>
      <TextField label="Name" name="name" defaultValue={category?.name} error={errors.name} />
      <TextField label="Description" name="description" defaultValue={category?.description ?? ""} error={errors.description} />
      <TextField label="Order" name="displayOrder" type="number" min={0} defaultValue={category?.displayOrder ?? 0} error={errors.displayOrder} />
      <div className="flex gap-2 sm:col-span-3">
        <Button type="submit" size="sm" loading={saving}>
          {category ? "Save" : "Add category"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
