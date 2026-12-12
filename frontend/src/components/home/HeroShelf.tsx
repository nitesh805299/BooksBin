/**
 * Hero ki shelf — site ka ek hi "bada" animated pal.
 * Page khulte hi bestseller covers ek-ek karke shelf par aakar khade hote hain.
 *
 * Animation pure CSS hai (globals.css mein `shelf-drop`), isliye JavaScript load hone se
 * pehle bhi chalti hai, aur "reduce motion" setting par apne aap band ho jaati hai.
 * Covers asli catalogue se aate hain (sabse zyada bikne wali books).
 */
import Link from "next/link";
import { BookCover } from "@/components/books/BookCover";
import type { BookSummary } from "@/types/api";

// Har kitaab ki height thodi alag (scale) — asli shelf jaisa. Aakhri kitaab thodi jhuki hui.
const SHAPES = [
  { scale: 0.9, tilt: 0 },
  { scale: 1, tilt: 0 },
  { scale: 0.86, tilt: 0 },
  { scale: 0.95, tilt: -5 },
];

export function HeroShelf({ books }: { books: BookSummary[] }) {
  const shelf = books.slice(0, SHAPES.length);

  return (
    <div className="relative">
      <div className="grid grid-cols-4 items-end gap-[5%] px-[4%]">
        {shelf.map((book, index) => {
          const shape = SHAPES[index] ?? { scale: 0.9, tilt: 0 };
          return (
            <div
              key={book.id}
              className="animate-[shelf-drop_0.7s_var(--ease-out-book)_both]"
              style={{ animationDelay: `${180 + index * 90}ms` }}
            >
              <Link
                href={`/books/${book.id}`}
                aria-label={`${book.title} by ${book.authorName}`}
                className="group block origin-bottom transition-transform duration-300 ease-[var(--ease-out-book)]"
                style={{ transform: `scale(${shape.scale}) rotate(${shape.tilt}deg)`, transformOrigin: shape.tilt ? "bottom left" : "bottom center" }}
              >
                <div className="shadow-[0_14px_24px_-14px_rgba(20,33,61,0.6)] transition-[transform,box-shadow] duration-300 group-hover:-translate-y-2 group-hover:shadow-[0_24px_32px_-16px_rgba(20,33,61,0.6)]">
                  <BookCover title={book.title} authorName={book.authorName} src={book.coverImageUrl} sizes="md" priority />
                </div>
              </Link>
            </div>
          );
        })}
      </div>
      {/* Shelf ka phatta */}
      <div className="relative h-3 rounded-[2px] bg-navy shadow-[0_10px_18px_-8px_rgba(20,33,61,0.55)]">
        <div className="absolute inset-x-0 top-0 h-px bg-white/15" />
      </div>
      <div className="mx-3 h-2 rounded-b-[2px] bg-navy-soft/70" />
    </div>
  );
}
