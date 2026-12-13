/**
 * Shop / catalogue page: search, category, price filter, sort aur pagination.
 * Filters URL mein rehte hain; server har URL ke liye backend se taaza results laata hai.
 */
import type { Metadata } from "next";
import { Suspense } from "react";
import { BookCard, BookCardSkeleton, BookGrid } from "@/components/books/BookCard";
import { ActiveFilters, DesktopFilters, MobileFilters, Pagination, SortSelect } from "@/components/shop/ShopFilters";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, ErrorNote } from "@/components/ui/States";
import { getCachedCategories } from "@/services/catalogue.cached";
import { type BookQuery, CatalogueUnavailableError, getBooks } from "@/services/catalogue.server";
import { plural } from "@/utils/format";

export const metadata: Metadata = { title: "Shop all books" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ShopPage({ searchParams }: { searchParams: SearchParams }) {
  const categories = await getCachedCategories();

  return (
    <div className="mx-auto max-w-[1240px] px-5 pt-10 pb-8 sm:pt-14">
      <Suspense fallback={<ShopHeaderFallback />}>
        <ShopHeader searchParams={searchParams} />
      </Suspense>

      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[14rem_1fr]">
        <Suspense>
          <DesktopFilters categories={categories} />
        </Suspense>
        <div>
          <div className="mb-6 flex items-center justify-between gap-3">
            <Suspense>
              <MobileFilters categories={categories} />
            </Suspense>
            <Suspense fallback={<span className="skeleton h-4 w-24" />}>
              <ResultCount searchParams={searchParams} />
            </Suspense>
            <Suspense>
              <SortSelect />
            </Suspense>
          </div>
          <Suspense>
            <ActiveFilters categories={categories} />
          </Suspense>
          <Suspense fallback={<ResultsSkeleton />}>
            <Results searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

async function toQuery(searchParams: SearchParams): Promise<BookQuery> {
  const params = await searchParams;
  return {
    search: first(params.search),
    category: first(params.category),
    minPrice: first(params.minPrice),
    maxPrice: first(params.maxPrice),
    inStock: first(params.inStock),
    sort: first(params.sort) ?? "popularity",
    page: first(params.page),
    limit: "24",
  };
}

async function ShopHeader({ searchParams }: { searchParams: SearchParams }) {
  const query = await toQuery(searchParams);
  const categories = await getCachedCategories();
  const category = categories.find((item) => item.slug === query.category);

  const title = query.search ? `Results for “${query.search}”` : category ? category.name : query.sort === "newest" ? "New arrivals" : query.sort === "popularity" ? "All books" : "All books";
  const description = query.search ? null : category?.description ?? "Every book in the shop. Narrow it down by shelf or price.";

  return (
    <header className="max-w-2xl">
      <h1 className="text-[clamp(2.2rem,5vw,3.4rem)]">{title}</h1>
      {description && <p className="mt-3 text-[1.05rem] text-sage">{description}</p>}
    </header>
  );
}

function ShopHeaderFallback() {
  return (
    <div aria-hidden>
      <div className="skeleton h-12 w-72" />
      <div className="skeleton mt-4 h-5 w-96 max-w-full" />
    </div>
  );
}

async function ResultCount({ searchParams }: { searchParams: SearchParams }) {
  const result = await getBooks(await toQuery(searchParams)).catch(() => null);
  if (!result) return null;
  return <p className="mr-auto text-sm text-sage lg:mr-0">{plural(result.meta.total, "book")}</p>;
}

async function Results({ searchParams }: { searchParams: SearchParams }) {
  const query = await toQuery(searchParams);
  const result = await getBooks(query).catch((error: unknown) => {
    if (error instanceof CatalogueUnavailableError) return null;
    throw error;
  });

  if (!result) {
    return <ErrorNote title="The shop is not responding.">Our catalogue service is unavailable. Please try again in a minute.</ErrorNote>;
  }

  if (result.items.length === 0) {
    return (
      <EmptyState title="No books match these filters" action={<ButtonLink href="/shop" variant="secondary">Clear filters</ButtonLink>}>
        {query.search ? "Check the spelling, or search by the author’s surname." : "Try another shelf or a wider price range."}
      </EmptyState>
    );
  }

  return (
    <>
      <BookGrid className="xl:grid-cols-4">
        {result.items.map((book, index) => (
          <BookCard key={book.id} book={book} priority={index < 4} />
        ))}
      </BookGrid>
      <Pagination page={result.meta.page} totalPages={result.meta.totalPages} />
    </>
  );
}

function ResultsSkeleton() {
  return (
    <BookGrid className="xl:grid-cols-4">
      {Array.from({ length: 8 }, (_, index) => (
        <BookCardSkeleton key={index} />
      ))}
    </BookGrid>
  );
}
