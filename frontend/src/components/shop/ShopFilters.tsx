"use client";

/**
 * Shop filters. Har filter URL mein save hota hai (?category=...&sort=...), isliye
 * page refresh ya link share karne par bhi wahi results dikhte hain.
 */
import { SlidersHorizontal, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import type { Category } from "@/types/api";
import { cn } from "@/utils/cn";

const PRICE_BANDS = [
  { label: "Under ₹250", min: "", max: "250" },
  { label: "₹250 to ₹400", min: "250", max: "400" },
  { label: "₹400 to ₹600", min: "400", max: "600" },
  { label: "Above ₹600", min: "600", max: "" },
];

export const SORTS = [
  { value: "popularity", label: "Most popular" },
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "title", label: "Title A to Z" },
];

export function useShopParams() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!("page" in changes)) next.delete("page");
    startTransition(() => router.push(`${pathname}?${next.toString()}`, { scroll: false }));
  }

  return { searchParams, update, pending };
}

function FilterPanel({ categories }: { categories: Category[] }) {
  const { searchParams, update } = useShopParams();
  const category = searchParams.get("category") ?? "";
  const min = searchParams.get("minPrice") ?? "";
  const max = searchParams.get("maxPrice") ?? "";
  const inStock = searchParams.get("inStock") === "true";

  return (
    <div className="space-y-9">
      <fieldset>
        <legend className="mb-3 font-serif text-lg text-navy">Shelf</legend>
        <ul className="space-y-0.5">
          <li>
            <FilterOption active={!category} onClick={() => update({ category: null })}>
              All shelves
            </FilterOption>
          </li>
          {categories.map((item) => (
            <li key={item.id}>
              <FilterOption active={category === item.slug} onClick={() => update({ category: item.slug })} count={item.bookCount}>
                {item.name}
              </FilterOption>
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset>
        <legend className="mb-3 font-serif text-lg text-navy">Price</legend>
        <ul className="space-y-0.5">
          {PRICE_BANDS.map((band) => {
            const active = min === band.min && max === band.max;
            return (
              <li key={band.label}>
                <FilterOption active={active} onClick={() => update(active ? { minPrice: null, maxPrice: null } : { minPrice: band.min || null, maxPrice: band.max || null })}>
                  {band.label}
                </FilterOption>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <label className="flex cursor-pointer items-center justify-between gap-3 text-[0.92rem] text-ink">
        In stock only
        <span className="relative inline-flex">
          <input type="checkbox" className="peer sr-only" checked={inStock} onChange={(event) => update({ inStock: event.target.checked ? "true" : null })} />
          <span className="h-6 w-11 rounded-full bg-linen-deep transition-colors peer-checked:bg-navy peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-navy" />
          <span className="absolute top-1 left-1 size-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
        </span>
      </label>
    </div>
  );
}

function FilterOption({ active, onClick, children, count }: { active: boolean; onClick: () => void; children: React.ReactNode; count?: number | undefined }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex w-full items-baseline justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[0.9rem] transition-colors",
        active ? "bg-navy text-paper" : "text-ink hover:bg-linen",
      )}
    >
      <span>{children}</span>
      {count !== undefined && <span className={cn("text-[0.75rem] tabular-nums", active ? "text-paper/70" : "text-slate")}>{count}</span>}
    </button>
  );
}

export function DesktopFilters({ categories }: { categories: Category[] }) {
  return (
    <aside className="hidden lg:block" aria-label="Filters">
      <FilterPanel categories={categories} />
    </aside>
  );
}

export function MobileFilters({ categories }: { categories: Category[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 items-center gap-2 rounded-full border border-rule bg-white/60 px-4 text-sm font-medium text-navy lg:hidden">
        <SlidersHorizontal className="size-4" /> Filters
      </button>
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-[60] lg:hidden">
            <motion.button type="button" aria-label="Close filters" className="absolute inset-0 bg-navy/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Filters"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 38 }}
              className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-paper px-5 pt-4 pb-8"
            >
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-2xl">Filters</h2>
                <button type="button" onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-full hover:bg-navy/5" aria-label="Close filters">
                  <X className="size-5" />
                </button>
              </div>
              <FilterPanel categories={categories} />
              <button type="button" onClick={() => setOpen(false)} className="mt-8 h-12 w-full rounded-full bg-navy font-semibold text-paper">
                Show results
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

export function SortSelect() {
  const { searchParams, update } = useShopParams();
  return (
    <label className="flex items-center gap-2 text-sm text-slate">
      <span className="hidden sm:inline">Sort by</span>
      <select
        value={searchParams.get("sort") ?? "popularity"}
        onChange={(event) => update({ sort: event.target.value })}
        className="h-10 rounded-full border border-rule bg-white/60 pr-8 pl-4 text-sm font-medium text-navy outline-none focus:border-navy"
        aria-label="Sort books"
      >
        {SORTS.map((sort) => (
          <option key={sort.value} value={sort.value}>
            {sort.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ActiveFilters({ categories }: { categories: Category[] }) {
  const { searchParams, update } = useShopParams();
  const chips: { label: string; clear: Record<string, null> }[] = [];
  const search = searchParams.get("search");
  const category = categories.find((item) => item.slug === searchParams.get("category"));
  const min = searchParams.get("minPrice");
  const max = searchParams.get("maxPrice");
  if (search) chips.push({ label: `“${search}”`, clear: { search: null } });
  if (category) chips.push({ label: category.name, clear: { category: null } });
  if (min || max) chips.push({ label: min && max ? `₹${min} to ₹${max}` : min ? `Above ₹${min}` : `Under ₹${max}`, clear: { minPrice: null, maxPrice: null } });
  if (searchParams.get("inStock") === "true") chips.push({ label: "In stock", clear: { inStock: null } });
  if (chips.length === 0) return null;

  return (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <button key={chip.label} type="button" onClick={() => update(chip.clear)} className="inline-flex items-center gap-1.5 rounded-full bg-linen px-3 py-1.5 text-[0.82rem] text-navy transition-colors hover:bg-linen-deep" aria-label={`Remove filter ${chip.label}`}>
          {chip.label} <X className="size-3" />
        </button>
      ))}
      <button type="button" onClick={() => update({ search: null, category: null, minPrice: null, maxPrice: null, inStock: null })} className="px-2 text-[0.82rem] text-slate underline underline-offset-4 hover:text-navy">
        Clear all
      </button>
    </div>
  );
}

export function Pagination({ page, totalPages }: { page: number; totalPages: number }) {
  const { update, pending } = useShopParams();
  if (totalPages <= 1) return null;
  const go = (target: number) => {
    update({ page: String(target) });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  return (
    <nav aria-label="Pages" className={cn("mt-16 flex items-center justify-center gap-4", pending && "opacity-60")}>
      <button type="button" onClick={() => go(page - 1)} disabled={page <= 1} className="h-10 rounded-full border border-rule px-5 text-sm font-medium text-navy disabled:opacity-35 hover:border-navy/40">
        Previous
      </button>
      <span className="text-sm text-slate tabular-nums">
        Page {page} of {totalPages}
      </span>
      <button type="button" onClick={() => go(page + 1)} disabled={page >= totalPages} className="h-10 rounded-full border border-rule px-5 text-sm font-medium text-navy disabled:opacity-35 hover:border-navy/40">
        Next
      </button>
    </nav>
  );
}
