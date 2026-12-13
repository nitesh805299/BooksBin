"use client";

/**
 * Hindi sahitya: "spatial closet" interface (Atelia prompt ka BooksBin version).
 *
 * - Kitaabon ki shelf wale gehre hare kamre mein, left par shishe ka "window" (editorial) aur
 *   upar 3 tabs; right par 2x4 tile wall (8 kitaabein) jo darshak ki taraf ghoomi hui hai.
 * - Tile click: uska card wall se nikal kar pop-out jagah aata hai (FLIP animation) aur window
 *   us kitaab ka view dikhata hai. Tabs, ← → keys, Esc (back) aur mouse parallax bhi chalte hain.
 * - Phone par: seedha stacked layout (tabs, window, tiles ki grid).
 * Saari kitaabein asli catalogue (Hindi Literature shelf) se aati hain.
 */
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { BookSummary } from "@/types/api";
import { formatINR } from "@/utils/format";
import "./hindi-spatial.css";

// Tile wall ki jagah (x, y, w, h — wall ke % mein). Left kolum chhota, right kolum bada aur nazdeek.
const SLOTS = [
  [0, 9, 46, 19],
  [0, 30, 46, 19],
  [0, 51, 46, 19],
  [0, 72, 46, 19],
  [52, 2, 48, 22],
  [52, 26, 48, 22],
  [52, 52, 48, 22],
  [52, 76, 48, 22],
] as const;

const TABS = [
  { key: "trending", label: "Trending", kicker: "Trending now", headline: ["Most read,", "right now"], layer: "a", match: null },
  { key: "classics", label: "Classics", kicker: "The classics", headline: ["Stories that", "shaped Hindi"], layer: "b", match: /premchand|bachchan|dinkar|yashpal|renu|bhandari|nirmal|bhisham|sahni|prasad/i },
  { key: "voices", label: "New voices", kicker: "New voices", headline: ["Fresh voices,", "same language"], layer: "c", match: /dubey|kaul|pathak|vishwas|geetanjali/i },
] as const;

const POP_DEFAULT = 2;

export function HindiSpatial({ books }: { books: BookSummary[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const roomRef = useRef<HTMLDivElement>(null);
  const planeRef = useRef<HTMLDivElement>(null);
  const popWrapRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const fromRect = useRef<DOMRect | null>(null);
  const inView = useRef(false);

  const tiles = useMemo(() => books.slice(0, SLOTS.length), [books]);
  // Har tab ki featured kitaab
  const featured = useMemo(
    () =>
      TABS.map((tab, index) => {
        const found = tab.match ? books.find((book) => tab.match?.test(book.authorName)) : books[0];
        return found ?? books[index] ?? books[0];
      }),
    [books],
  );

  const [tab, setTab] = useState(0);
  const [capTab, setCapTab] = useState(0);
  const [capHide, setCapHide] = useState(false);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [popId, setPopId] = useState<string | null>(tiles[POP_DEFAULT]?.id ?? tiles[0]?.id ?? null);

  const popBook = books.find((book) => book.id === popId) ?? tiles[0];
  const picked = pickedId ? books.find((book) => book.id === pickedId) ?? null : null;

  const changeTab = useCallback(
    (next: number) => {
      setPickedId(null);
      if (next === tab) return;
      setTab(next);
      // Caption: neeche gir kar gaayab, 300ms baad naya text upar aata hai.
      setCapHide(true);
      setTimeout(() => {
        setCapTab(next);
        setCapHide(false);
      }, 300);
    },
    [tab],
  );

  const pickTile = useCallback((book: BookSummary, element: HTMLElement) => {
    fromRect.current = element.getBoundingClientRect();
    setPopId(book.id);
    setPickedId(book.id);
  }, []);

  // FLIP: card tile ki jagah se apni jagah tak udta hai.
  useLayoutEffect(() => {
    const from = fromRect.current;
    const pop = popRef.current;
    if (!from || !pop) return;
    fromRect.current = null;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const to = pop.getBoundingClientRect();
    if (to.width === 0) return;
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    pop.animate(
      [
        { transformOrigin: "0 0", transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width}, ${from.height / to.height})`, opacity: 0.6 },
        { transformOrigin: "0 0", transform: "none", opacity: 1 },
      ],
      { duration: 650, easing: "cubic-bezier(.2,.85,.25,1.05)" },
    );
  }, [popId]);

  // Mouse parallax (sirf jab tak hil raha ho tab frame chalta hai) + keyboard.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let raf = 0;
    const apply = () => {
      planeRef.current?.style.setProperty("--py", `${cx * 5}deg`);
      planeRef.current?.style.setProperty("--px", `${-cy * 3}deg`);
      if (roomRef.current) roomRef.current.style.transform = `translate(${-cx * 18}px, ${-cy * 10}px)`;
      if (popWrapRef.current) popWrapRef.current.style.transform = `translate(${cx * 14}px, ${cy * 8}px)`;
    };
    const loop = () => {
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      apply();
      raf = Math.abs(tx - cx) > 0.0005 || Math.abs(ty - cy) > 0.0005 ? requestAnimationFrame(loop) : 0;
    };
    const onMove = (event: PointerEvent) => {
      if (reduce || !fine) return;
      const box = section.getBoundingClientRect();
      tx = (event.clientX - box.left) / box.width - 0.5;
      ty = (event.clientY - box.top) / box.height - 0.5;
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const observer = new IntersectionObserver(([entry]) => (inView.current = (entry?.intersectionRatio ?? 0) >= 0.6), { threshold: [0, 0.6, 1] });
    observer.observe(section);
    const onKey = (event: KeyboardEvent) => {
      if (!inView.current) return;
      const tag = (event.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (event.key === "Escape") setPickedId(null);
      else if (event.key === "ArrowRight") changeTab((tab + 1) % TABS.length);
      else if (event.key === "ArrowLeft") changeTab((tab + TABS.length - 1) % TABS.length);
    };
    section.addEventListener("pointermove", onMove);
    section.addEventListener("pointerleave", onLeave);
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("keydown", onKey);
    };
  }, [changeTab, tab]);

  if (books.length === 0) return null;
  const capDef = TABS[capTab] ?? TABS[0];
  const capBook = featured[capTab] ?? books[0];

  return (
    <section ref={sectionRef} className="hs" aria-labelledby="hindi-title" lang="en">
      <div ref={roomRef} className="hs-room" aria-hidden>
        <ClosetRoom />
      </div>
      <div className="hs-shade" aria-hidden />

      {/* ───────── Desktop: 3D scene ───────── */}
      <div className="hs-scene hidden lg:block">
        <div className="hs-stage">
          <p className="hs-corner hs-corner--title" id="hindi-title">
            <span lang="hi">हिंदी साहित्य</span>
            <small>Hindi sahitya shelf</small>
          </p>
          <Link href="/shop?category=hindi-literature-novels" className="hs-corner hs-corner--bl underline-offset-4 hover:underline">
            Browse all Hindi books
          </Link>
          <p className="hs-corner hs-corner--br">{books.length} titles on this shelf</p>

          <div ref={planeRef} className="hs-plane">
            {/* Featured window */}
            <div className="hs-win">
              <div role="tablist" aria-label="Hindi sahitya" className="hs-tabs">
                {TABS.map((item, index) => (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={tab === index}
                    onClick={() => changeTab(index)}
                    className="hs-glass hs-tab"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="hs-frame" />
              <div className="hs-photo">
                {TABS.map((item, index) => {
                  const book = featured[index];
                  return (
                    <div key={item.key} className={`hs-layer hs-layer--${item.layer}`} data-on={!picked && tab === index}>
                      <span className="hs-devanagari" aria-hidden lang="hi">
                        साहित्य
                      </span>
                      {book?.coverImageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={book.coverImageUrl} alt="" className="hs-cover hs-cover--ed" draggable={false} />
                      )}
                    </div>
                  );
                })}
                <div className="hs-layer hs-layer--book" data-on={Boolean(picked)}>
                  <span className="hs-devanagari" aria-hidden lang="hi">
                    साहित्य
                  </span>
                  {picked?.coverImageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={picked.coverImageUrl} alt={`Cover of ${picked.title}`} className="hs-cover" draggable={false} />
                  )}
                </div>
                <div className="hs-overlay" />

                {!picked && (
                  <div className="hs-caption" data-hide={capHide} aria-live="polite">
                    <p className="hs-kicker">{capDef.kicker}</p>
                    <h3 className="hs-headline">
                      {capDef.headline[0]}
                      <br />
                      {capDef.headline[1]}
                    </h3>
                    {capBook && (
                      <p className="hs-sub">
                        {capBook.title}, {capBook.authorName}
                      </p>
                    )}
                  </div>
                )}

                {picked && (
                  <div className="hs-side">
                    <p className="hs-kicker">Hindi sahitya / {picked.authorName}</p>
                    <h3 className="hs-headline">{picked.title}</h3>
                    <p className="hs-sub">
                      {formatINR(picked.sellingPrice)}
                      {picked.discountPercent > 0 ? `  ·  ${picked.discountPercent}% off` : ""}
                    </p>
                    <div className="hs-pills">
                      <Link href={`/books/${picked.id}`} className="hs-pill hs-pill--solid">
                        View book
                      </Link>
                      <button type="button" onClick={() => setPickedId(null)} className="hs-pill hs-pill--line">
                        ← Back
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Tile wall */}
            <div className="hs-wall">
              {tiles.map((book, index) => {
                const [x, y, w, h] = SLOTS[index] ?? SLOTS[0];
                return (
                  <button
                    key={book.id}
                    type="button"
                    className="hs-glass hs-tile"
                    data-hidden={popId === book.id}
                    style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}
                    onClick={(event) => pickTile(book, event.currentTarget)}
                    aria-label={`${book.title} by ${book.authorName}`}
                  >
                    {book.coverImageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={book.coverImageUrl} alt="" draggable={false} />
                    )}
                    <span>{book.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pop-out card: plane ke bahar, isliye ghoomi hui wall ise kabhi dhak nahi sakti */}
          {popBook && (
            <div ref={popWrapRef} className="hs-popwrap">
              <div ref={popRef} className="hs-pop" role="button" tabIndex={0} onClick={() => setPickedId(popBook.id)} onKeyDown={(event) => event.key === "Enter" && setPickedId(popBook.id)} aria-label={`Show ${popBook.title}`}>
                {popBook.coverImageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={popBook.coverImageUrl} alt="" draggable={false} />
                )}
                <span className="hs-pop-name">{popBook.title}</span>
                <span className="hs-pop-meta">
                  {formatINR(popBook.sellingPrice)} · {popBook.authorName.split(" ").slice(-1)[0]}
                </span>
                <Link href={`/books/${popBook.id}`} className="hs-pop-arrow" aria-label={`Open ${popBook.title}`} onClick={(event) => event.stopPropagation()}>
                  <svg viewBox="0 0 14 14" className="size-[55%]" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden>
                    <path d="M4 10 L10 4 M5 4h5v5" />
                  </svg>
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ───────── Phone / tablet: stacked layout ───────── */}
      <div className="relative px-4 pt-14 pb-16 lg:hidden">
        <h2 className="font-serif text-[2rem] !text-white" lang="hi">
          हिंदी साहित्य
        </h2>
        <p className="mt-1 text-sm text-white/65">Hindi sahitya shelf</p>

        <div role="tablist" aria-label="Hindi sahitya" className="mt-6 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {TABS.map((item, index) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === index && !picked}
              onClick={() => changeTab(index)}
              className={`lbl h-9 shrink-0 rounded-full border px-4 transition-colors ${tab === index && !picked ? "border-white bg-white text-night" : "border-white/30 text-white/85 hover:bg-white/10"}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {(() => {
          const shown = picked ?? capBook;
          if (!shown) return null;
          return (
            <div className="relative mt-5 flex gap-4 overflow-hidden rounded-3xl border border-white/25 bg-[linear-gradient(160deg,rgba(255,255,255,0.1),rgba(255,255,255,0)_45%),rgba(82,106,91,0.82)] p-4 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.8)]">
              <div className="w-[34%] shrink-0">
                {shown.coverImageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={shown.coverImageUrl} alt={`Cover of ${shown.title}`} className="w-full rounded-[4px] shadow-[0_18px_26px_-12px_rgba(0,0,0,0.7)]" />
                )}
              </div>
              <div className="min-w-0 flex-1 self-center">
                <p className="text-[11px] tracking-[0.12em] text-white/75 uppercase">{picked ? `Hindi sahitya / ${picked.authorName}` : capDef.kicker}</p>
                <p className="mt-2 font-serif text-[1.5rem] leading-[1.08] text-white">{picked ? picked.title : `${capDef.headline[0]} ${capDef.headline[1]}`}</p>
                <p className="mt-2 text-xs text-white/70">
                  {picked ? formatINR(picked.sellingPrice) : `${capBook?.title}, ${capBook?.authorName}`}
                </p>
                <div className="mt-4 flex gap-2">
                  <Link href={`/books/${shown.id}`} className="hs-pill hs-pill--solid">
                    View book
                  </Link>
                  {picked && (
                    <button type="button" onClick={() => setPickedId(null)} className="hs-pill hs-pill--line">
                      ← Back
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        <ul className="mt-5 grid grid-cols-2 gap-3">
          {tiles.map((book) => (
            <li key={book.id}>
              <button
                type="button"
                onClick={() => setPickedId(book.id)}
                className={`flex w-full flex-col items-center rounded-2xl border p-3 text-center text-white transition-colors ${pickedId === book.id ? "border-white/70 bg-white/20" : "border-white/20 bg-white/[0.08] hover:bg-white/15"}`}
              >
                {book.coverImageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={book.coverImageUrl} alt="" loading="lazy" className="h-28 w-auto rounded-[3px] object-contain shadow-[0_10px_16px_-8px_rgba(0,0,0,0.6)]" />
                )}
                <span className="mt-2 line-clamp-2 text-[0.8rem] leading-tight">{book.title}</span>
              </button>
            </li>
          ))}
        </ul>
        <Link href="/shop?category=hindi-literature-novels" className="mt-6 inline-flex h-11 items-center rounded-full bg-white px-6 text-sm font-semibold text-night">
          Browse all Hindi books
        </Link>
      </div>
    </section>
  );
}

/**
 * Kitaabon ki shelf wala gehra hara kamra: 3 shelf, har par alag-alag rang/unchai ki jild,
 * shelf ke neeche garam LED roshni. Seed se banta hai, isliye server aur browser par ek jaisa.
 */
function ClosetRoom() {
  const rows = useMemo(() => {
    let seed = 20261213;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const colours = ["#17291f", "#1e3a2e", "#24402f", "#2c4a38", "#3a4733", "#1a2e25", "#4a3b2a", "#31291f"];
    return [250, 520, 790].map((board) => {
      const items: { x: number; w: number; h: number; fill: string; tilt: number; o: number }[] = [];
      let x = -20;
      while (x < 1640) {
        const w = 18 + rand() * 30;
        items.push({ x, w, h: 120 + rand() * 90, fill: colours[Math.floor(rand() * colours.length)] ?? "#1e3a2e", tilt: rand() > 0.93 ? (rand() - 0.5) * 14 : 0, o: 0.55 + rand() * 0.4 });
        x += w + 1.5;
      }
      return { board, items };
    });
  }, []);

  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="hs-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a1510" />
          <stop offset="1" stopColor="#13241a" />
        </linearGradient>
        <linearGradient id="hs-led" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f0cf8f" stopOpacity="0.55" />
          <stop offset="1" stopColor="#f0cf8f" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#hs-wall)" />
      {rows.map((row) => (
        <g key={row.board}>
          {row.items.map((item, index) => (
            <rect
              key={index}
              x={item.x}
              y={row.board - item.h}
              width={item.w}
              height={item.h}
              rx={2}
              fill={item.fill}
              opacity={item.o}
              transform={item.tilt ? `rotate(${item.tilt} ${item.x + item.w / 2} ${row.board})` : undefined}
            />
          ))}
          <rect x="0" y={row.board} width="1600" height="12" fill="#2a1f14" opacity="0.9" />
          <rect x="0" y={row.board + 12} width="1600" height="80" fill="url(#hs-led)" />
          <rect x="0" y={row.board + 10} width="1600" height="2" fill="#f6dba2" opacity="0.7" />
        </g>
      ))}
    </svg>
  );
}
