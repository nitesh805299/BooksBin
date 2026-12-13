"use client";

/**
 * Quick view (Vasari prompt ka "paper sheet + ink reveal").
 *
 * 1. Cover ke size aur jhukaav (−4.5°) wali ek kaagaz ki sheet seedhi hokar poori screen bhar deti hai.
 * 2. Har text line apne mask se upar uthti hai.
 * 3. Cover "syahi ke dhabbon" ki tarah phailta hai: SVG mask mein 7 circles, jinke kinare
 *    feTurbulence + feDisplacementMap se fate-fate (ink jaise) ho jaate hain.
 * Close par sheet wapas cover ke size mein simat jaati hai.
 */
import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AddToBagButton } from "@/components/books/AddToBagButton";
import { WishlistButton } from "@/components/books/WishlistButton";
import { Price, Stars } from "@/components/books/Price";
import { api } from "@/services/api";
import type { BookDetail, BookSummary } from "@/types/api";

const SHEET_EASE = "cubic-bezier(.76,0,.18,1)";
const TEXT_EASE = "cubic-bezier(.2,.8,.2,1)";
// Poster ka viewBox 2:3 (kitaab ka cover).
const VW = 400;
const VH = 600;
const BLOBS = [
  { cx: 126, cy: 220, delay: 0 },
  { cx: 287, cy: 400, delay: 120 },
  { cx: 211, cy: 80, delay: 220 },
  { cx: 76, cy: 507, delay: 300 },
  { cx: 338, cy: 167, delay: 360 },
  { cx: 219, cy: 573, delay: 420 },
  { cx: 194, cy: 313, delay: 180 },
];

export function QuickViewSheet({ book, fromRect, onClose }: { book: BookSummary; fromRect: DOMRect; onClose: () => void }) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const blobRefs = useRef<(SVGCircleElement | null)[]>([]);
  const closeRef = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  const [detail, setDetail] = useState<BookDetail | null>(null);

  // Poori jaankari (description, publisher) backend se.
  useEffect(() => {
    let cancelled = false;
    api
      .get<BookDetail>(`/books/${book.id}`)
      .then((data) => !cancelled && setDetail(data))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [book.id]);

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // 1. Sheet cover se phailti hai
    sheet.style.transformOrigin = `${fromRect.left + fromRect.width / 2}px ${fromRect.top + fromRect.height / 2}px`;
    sheet.animate(
      [
        { clipPath: insetFor(fromRect), transform: "rotate(-4.5deg)" },
        { clipPath: "inset(0px 0px 0px 0px round 0px)", transform: "rotate(0deg)" },
      ],
      { duration: reduce ? 1 : 1050, easing: SHEET_EASE, fill: "both" },
    );

    // 2. Text lines upar uthti hain
    sheet.querySelectorAll<HTMLElement>("[data-rise]").forEach((line, index) => {
      line.animate([{ transform: "translateY(110%)" }, { transform: "translateY(0)" }], {
        duration: reduce ? 1 : 900,
        delay: reduce ? 0 : 620 + index * 75,
        easing: TEXT_EASE,
        fill: "both",
      });
    });

    // 3. Ink blots
    const start = performance.now() + (reduce ? -5000 : 520);
    let raf = 0;
    const grow = (now: number) => {
      BLOBS.forEach((blob, index) => {
        const p = Math.min(1, Math.max(0, (now - start - blob.delay) / 1250));
        const eased = 1 - (1 - p) ** 3;
        blobRefs.current[index]?.setAttribute("r", String(eased * 620));
      });
      if (now - start < 2400) raf = requestAnimationFrame(grow);
    };
    raf = requestAnimationFrame(grow);

    const focusTimer = setTimeout(() => closeRef.current?.focus({ preventScroll: true }), reduce ? 0 : 700);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus({ preventScroll: true });
    };
  }, [fromRect]);

  function close() {
    const sheet = sheetRef.current;
    if (!sheet || closing.current) return;
    closing.current = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    sheet.getAnimations().forEach((animation) => animation.cancel());
    const anim = sheet.animate(
      [
        { clipPath: "inset(0px 0px 0px 0px round 0px)", transform: "rotate(0deg)" },
        { clipPath: insetFor(fromRect), transform: "rotate(-4.5deg)" },
      ],
      { duration: reduce ? 1 : 850, easing: SHEET_EASE, fill: "both" },
    );
    anim.onfinish = onClose;
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const description = detail?.description?.split(/\n{2,}/)[0] ?? null;

  // Portal: sheet ko seedha <body> mein lagate hain. Hero section ke andar rehne par woh section ki
  // "stacking context" mein band rehti thi aur site header (z-40) uske upar chadh jaata tha.
  return createPortal(
    <div ref={sheetRef} role="dialog" aria-modal="true" aria-label={book.title} className="fixed inset-0 z-[60] overflow-y-auto bg-[#f6f7f1]">
      <div className="flex h-[84px] items-center justify-between px-8 max-md:h-16 max-md:px-4">
        <button
          ref={closeRef}
          type="button"
          onClick={close}
          className="lbl inline-flex h-[21px] items-center gap-1.5 border border-night/85 px-2 text-night hover:bg-night hover:text-paper"
        >
          <X className="size-3" aria-hidden /> Close / बंद
        </button>
        <span className="lbl text-moss">Quick view</span>
      </div>

      <div className="mx-auto grid min-h-[calc(100dvh-84px)] max-w-[1280px] items-center gap-[4vw] px-[6vw] pb-14 md:grid-cols-2 max-md:gap-6 max-md:px-[22px]">
        {/* Poster: ink se ubharta cover */}
        <div className="flex justify-center md:order-2">
          <svg viewBox={`0 0 ${VW} ${VH}`} className="h-[min(72vh,620px)] w-auto max-w-full drop-shadow-[0_30px_40px_rgba(15,31,23,.3)] max-md:h-[44svh]" aria-hidden>
            <defs>
              <filter id="ink" x="-50%" y="-50%" width="200%" height="200%">
                <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves={3} seed={7} result="noise" />
                <feDisplacementMap in="SourceGraphic" in2="noise" scale={120} xChannelSelector="R" yChannelSelector="G" />
              </filter>
              <mask id="inkMask" maskUnits="userSpaceOnUse" x={-200} y={-200} width={VW + 400} height={VH + 400}>
                <g filter="url(#ink)" fill="#fff">
                  {BLOBS.map((blob, index) => (
                    <circle
                      key={index}
                      ref={(el) => {
                        blobRefs.current[index] = el;
                      }}
                      cx={blob.cx}
                      cy={blob.cy}
                      r={0}
                    />
                  ))}
                </g>
              </mask>
              <clipPath id="posterClip">
                <rect width={VW} height={VH} rx={6} />
              </clipPath>
            </defs>
            <g clipPath="url(#posterClip)">
              <g mask="url(#inkMask)">
                <rect width={VW} height={VH} fill="#1E3A2E" />
                {book.coverImageUrl && <image href={book.coverImageUrl} width={VW} height={VH} preserveAspectRatio="xMidYMid slice" />}
              </g>
            </g>
          </svg>
        </div>

        {/* Text */}
        <div className="flex max-w-[520px] flex-col gap-[18px] md:order-1">
          <Line>
            <p className="lbl !font-medium text-moss">{book.category.name}</p>
          </Line>
          <Line>
            <h2 className="text-[clamp(40px,5vw,76px)] leading-none tracking-[-0.025em] text-night">{book.title}</h2>
          </Line>
          <Line>
            <p className="lbl text-sage">
              {book.authorName}
              {detail?.language ? ` / ${detail.language}` : ""}
              {detail?.publisher ? ` / ${detail.publisher}` : ""}
            </p>
          </Line>
          {book.rating.count > 0 && book.rating.average !== null && (
            <Line>
              <p className="flex items-center gap-2 text-sm text-sage">
                <Stars value={book.rating.average} /> {book.rating.average.toFixed(1)} from {book.rating.count} reviews
              </p>
            </Line>
          )}
          <Line>
            <p className="line-clamp-5 max-w-[42ch] font-serif text-[17px] leading-[1.55] text-ink/90">
              {description ?? (detail ? "A favourite on our shelves. Open the book page for full details." : " ")}
            </p>
          </Line>
          <Line>
            <Price sellingPrice={book.sellingPrice} mrp={book.mrp} discountPercent={book.discountPercent} size="lg" />
          </Line>
          <Line>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <AddToBagButton bookId={book.id} title={book.title} disabled={!book.inStock} />
              <WishlistButton bookId={book.id} title={book.title} size="lg" className="size-[3.25rem]" />
              <Link href={`/books/${book.id}`} className="lbl inline-flex h-11 items-center border border-pine px-5 text-pine hover:bg-pine hover:text-paper">
                Full details / पूरी जानकारी
              </Link>
            </div>
          </Line>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Har line ka apna mask — text neeche se upar uthta hai, fade nahi hota. */
function Line({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-hidden pb-1">
      <div data-rise>{children}</div>
    </div>
  );
}

function insetFor(rect: DOMRect) {
  const top = Math.max(0, rect.top);
  const left = Math.max(0, rect.left);
  const right = Math.max(0, window.innerWidth - rect.right);
  const bottom = Math.max(0, window.innerHeight - rect.bottom);
  return `inset(${top}px ${right}px ${bottom}px ${left}px round 3px)`;
}
