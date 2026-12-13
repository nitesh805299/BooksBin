/**
 * Catalogue ka ek item: gradient kinare aur BooksBin watermark wala premium card.
 * Hover par card thoda uthta hai aur cover halka zoom hota hai.
 */
import Link from "next/link";
import type { BookSummary } from "@/types/api";
import { BookCover } from "./BookCover";
import { Price, Stars, StockNote } from "./Price";
import { WishlistButton } from "./WishlistButton";
import { AddToBagButton } from "./AddToBagButton";

export function BookCard({ book, priority = false }: { book: BookSummary; priority?: boolean }) {
  return (
    <article className="gb-card watermark-light group relative flex flex-col p-2.5 pb-3.5 hover:-translate-y-1.5 hover:shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_28px_44px_-24px_rgba(15,31,23,0.6)] sm:p-3 sm:pb-4">
      <div className="relative">
        <Link href={`/books/${book.id}`} className="block rounded-[5px]" aria-label={`${book.title} by ${book.authorName}`}>
          <div className="relative overflow-hidden rounded-[5px] shadow-[0_14px_22px_-14px_rgba(15,31,23,0.55)] transition-transform duration-500 ease-[var(--ease-out-book)] group-hover:scale-[1.02]">
            {/* -L (bada) size: card par cover dhundhla na dikhe */}
            <BookCover title={book.title} authorName={book.authorName} src={book.coverImageUrl} sizes="lg" priority={priority} className={book.inStock ? undefined : "opacity-60 grayscale-[0.4]"} />
            <Stamp />
          </div>
        </Link>
        <WishlistButton bookId={book.id} title={book.title} className="absolute top-2 right-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 [&[aria-pressed=true]]:opacity-100" />
      </div>

      <div className="mt-3.5 flex flex-1 flex-col px-1">
        <h3 className="font-serif text-[1.02rem] leading-snug text-pine">
          <Link href={`/books/${book.id}`} className="line-clamp-2 decoration-moss/60 underline-offset-[3px] hover:underline">
            {book.title}
          </Link>
        </h3>
        <p className="mt-0.5 line-clamp-1 text-[0.85rem] text-sage">{book.authorName}</p>
        {book.rating.count > 0 && book.rating.average !== null && (
          <p className="mt-1 flex items-center gap-1.5 text-[0.75rem] text-sage">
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

/** Cover ke kone par chhota BooksBin watermark (khuli kitaab + naam). */
export function Stamp({ className }: { className?: string }) {
  return (
    <span aria-hidden className={`pointer-events-none absolute right-1.5 bottom-1.5 flex items-center gap-1 rounded-full bg-night/35 px-1.5 py-[3px] text-[7.5px] font-semibold tracking-[0.12em] text-white/80 uppercase ${className ?? ""}`}>
      <svg viewBox="0 0 24 16" className="h-[7px] w-[11px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
        <path d="M2 3c4-2 7-2 10 0 3-2 6-2 10 0v11c-4-2-7-2-10 0-3-2-6-2-10 0z" />
      </svg>
      BooksBin
    </span>
  );
}

export function BookCardSkeleton() {
  return (
    <div aria-hidden className="gb-card flex flex-col p-3">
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
