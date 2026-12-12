"use client";

/**
 * Search overlay: type karte hi (thoda ruk kar — "debounce") results dikhte hain.
 * Enter dabane par poora search results page (/shop?search=...) khulta hai.
 */
import { AnimatePresence, motion } from "motion/react";
import { Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BookCover } from "@/components/books/BookCover";
import { api } from "@/services/api";
import type { BookSummary } from "@/types/api";
import { formatINR } from "@/utils/format";

export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<BookSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .getPage<BookSummary>(`/books?search=${encodeURIComponent(term)}&limit=6&sort=popularity`)
        .then(({ data, meta }) => {
          if (cancelled) return;
          setResults(data);
          setTotal(meta.total);
        })
        .catch(() => !cancelled && setResults([]))
        .finally(() => !cancelled && setLoading(false));
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  // 2 akshar se kam = abhi suggestions dikhao, purane results nahi.
  const short = query.trim().length < 2;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const term = query.trim();
    if (!term) return;
    onClose();
    router.push(`/shop?search=${encodeURIComponent(term)}`);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[65]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <button type="button" className="absolute inset-0 bg-navy/45 backdrop-blur-[2px]" aria-label="Close search" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Search books"
            initial={{ y: -24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -12, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative mx-auto mt-0 w-full max-w-2xl bg-paper shadow-[0_32px_64px_-32px_rgba(20,33,61,0.5)] sm:mt-[8vh] sm:rounded-2xl"
          >
            <form onSubmit={submit} className="flex items-center gap-3 border-b border-rule px-5">
              <Search className="size-5 shrink-0 text-slate" aria-hidden />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by title or author"
                aria-label="Search by title or author"
                className="h-16 flex-1 bg-transparent font-serif text-xl text-navy outline-none placeholder:text-slate/60"
                autoComplete="off"
                enterKeyHint="search"
              />
              {loading && !short && <span className="size-4 animate-spin rounded-full border-2 border-navy/20 border-t-navy" aria-hidden />}
              <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-full text-slate hover:bg-navy/5" aria-label="Close search">
                <X className="size-4" />
              </button>
            </form>

            <div className="max-h-[65vh] overflow-y-auto p-2">
              {short ? (
                <div className="px-3 py-5 text-sm text-slate">
                  <p className="mb-3">Try searching for</p>
                  <div className="flex flex-wrap gap-2">
                    {["Premchand", "Atomic Habits", "Agatha Christie", "Gulzar", "Murakami", "Ikigai"].map((term) => (
                      <button key={term} type="button" onClick={() => setQuery(term)} className="rounded-full border border-rule px-3 py-1.5 text-navy transition-colors hover:border-navy/40 hover:bg-white">
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              ) : results.length === 0 && !loading ? (
                <p className="px-3 py-8 text-center text-sm text-slate">No books match “{query.trim()}”. Check the spelling, or try the author’s surname.</p>
              ) : (
                <ul>
                  {results.map((book) => (
                    <li key={book.id}>
                      <Link href={`/books/${book.id}`} onClick={onClose} className="flex items-center gap-4 rounded-xl px-3 py-2.5 transition-colors hover:bg-linen">
                        <BookCover title={book.title} src={book.coverImageUrl} sizes="sm" className="w-10 shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-serif text-[1.02rem] text-navy">{book.title}</span>
                          <span className="block truncate text-[0.82rem] text-slate">{book.authorName}</span>
                        </span>
                        <span className="text-sm font-semibold text-navy tabular-nums">{formatINR(book.sellingPrice)}</span>
                      </Link>
                    </li>
                  ))}
                  {total > results.length && (
                    <li>
                      <button type="button" onClick={submit} className="w-full rounded-xl px-3 py-3 text-left text-sm font-semibold text-navy hover:bg-linen">
                        See all {total} results
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
