/**
 * Catalogue ka ek item. Card ka dabba (border/shadow) nahi — sirf cover aur text,
 * jaise dukaan ki shelf par kitaab. Hover par cover thoda uthta hai.
 */
import Link from "next/link";
import type { BookSummary } from "@/types/api";
import { BookCover } from "./BookCover";
import { Price, Stars, StockNote } from "./Price";
import { WishlistButton } from "./WishlistButton";
import { AddToBagButton } from "./AddToBagButton";

export function BookCard({ book, priority = false }: { book: BookSummary; priority?: boolean }) {
  return (
    <article className="group relative flex flex-col">
      <div className="relative">
        <Link href={`/books/${book.id}`} className="block rounded-[3px]" aria-label={`${book.title} by ${book.authorName}`}>
          <div className="transition-[transform,box-shadow] duration-300 ease-[var(--ease-out-book)] group-hover:-translate-y-1.5 group-hover:shadow-[0_18px_30px_-16px_rgba(20,33,61,0.45)] rounded-[3px] shadow-[0_6px_14px_-10px_rgba(20,33,61,0.35)]">
            <BookCover title={book.title} authorName={book.authorName} src={book.coverImageUrl} sizes="sm" priority={priority} className={book.inStock ? undefined : "opacity-60 grayscale-[0.4]"} />
          </div>
        </Link>
        <WishlistButton bookId={book.id} title={book.title} className="absolute top-2 right-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 [&[aria-pressed=true]]:opacity-100" />
      </div>

      <div className="mt-3.5 flex flex-1 flex-col">
        <h3 className="font-serif text-[1.02rem] leading-snug text-navy">
          <Link href={`/books/${book.id}`} className="line-clamp-2 decoration-gilt/60 underline-offset-[3px] hover:underline">
            {book.title}
          </Link>
        </h3>
        <p className="mt-0.5 line-clamp-1 text-[0.85rem] text-slate">{book.authorName}</p>
        {book.rating.count > 0 && book.rating.average !== null && (
          <p className="mt-1 flex items-center gap-1.5 text-[0.75rem] text-slate">
            <Stars value={book.rating.average} className="text-[0.8rem]" />
            <span>({book.rating.count})</span>
          </p>
        )}
        <div className="mt-auto flex items-end justify-between gap-2 pt-2.5">
          <div className="flex flex-col gap-0.5">
            <Price sellingPrice={book.sellingPrice} mrp={book.mrp} discountPercent={book.discountPercent} />
            <StockNote inStock={book.inStock} lowStock={book.lowStock} availableStock={book.availableStock} />
          </div>
          <AddToBagButton bookId={book.id} disabled={!book.inStock} compact title={book.title} />
        </div>
      </div>
    </article>
  );
}

export function BookCardSkeleton() {
  return (
    <div aria-hidden className="flex flex-col">
      <div className="skeleton aspect-[2/3]" />
      <div className="skeleton mt-3.5 h-4 w-4/5" />
      <div className="skeleton mt-2 h-3 w-1/2" />
      <div className="skeleton mt-4 h-4 w-1/3" />
    </div>
  );
}

export function BookGrid({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 xl:grid-cols-5 ${className}`}>{children}</div>;
}
