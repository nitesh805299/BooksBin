"use client";

/**
 * Hero: kitaabon ki endless 3D shelf (Leon Vasari "VHS shelf" prompt ka BooksBin version).
 *
 * - Bestseller kitaabein jild (spine) baahar karke khadi hain; beech wali kitaab shelf se nikal kar
 *   3D mein ghoomti hai aur apna asli cover dikhati hai.
 * - Spine click, arrows, shelf tabs, drag, horizontal scroll ya ← → keys se kitaab badalti hai.
 * - Neeche title / author / price mask se slide hote hain.
 * - Custom ring cursor: spine par chhota, cover par hara "OPEN / देखें" disc.
 * - Cover click: QuickViewSheet (kaagaz ki sheet cover se phailti hai).
 *
 * Saari motion ek requestAnimationFrame loop + Web Animations API se. Koi opacity fade nahi —
 * har reveal mask slide, clip ya scale hai.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { BookSummary } from "@/types/api";
import { cn } from "@/utils/cn";
import { formatINR } from "@/utils/format";
import { HeroBackdrop } from "./HeroBackdrop";
import { QuickViewSheet } from "./QuickViewSheet";
import { expDecay, shelfSize, shelfX, smoothstep, wrap, type ShelfSize } from "./shelfMath";

const COPIES = 3;
// Palette ki jild ke rang. Halke rang par gehra text.
const CLOTH = ["#1E3A2E", "#3E5A3F", "#0F1F17", "#6B7F67", "#3D4337", "#C7CBB8"];
const LIGHT_CLOTH = new Set(["#6B7F67", "#C7CBB8"]);
const EASE = "cubic-bezier(.2,.8,.2,1)";

interface Props {
  books: BookSummary[];
}

export function HeroShelf3D({ books }: Props) {
  const n = books.length;
  const total = n * COPIES;

  // ── DOM refs ──
  const sectionRef = useRef<HTMLElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const shelfRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const tapeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const ringRef = useRef<HTMLButtonElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const titleMask = useRef<HTMLDivElement>(null);
  const subMask = useRef<HTMLDivElement>(null);
  const priceMask = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);

  // ── Motion state (refs: har frame badalti hai, React re-render nahi chahiye) ──
  const startIndex = Math.min(2, n - 1);
  const m = useRef({
    s: startIndex + n, // middle copy
    T: startIndex + n,
    size: shelfSize(400) as ShelfSize,
    W: 0,
    hover: -1,
    lift: new Float32Array(total),
    mx: -1e4,
    my: -1e4,
    cx: -1e4,
    cy: -1e4,
    tiltX: 0,
    tiltY: 0,
    inside: false,
    onCover: false,
    overBtn: false,
    dragging: false,
    pointerDown: false,
    downX: 0,
    downT: 0,
    moved: false,
    wheelTimer: 0 as ReturnType<typeof setTimeout> | 0,
    active: -1,
    open: false,
    reduce: false,
  });

  const [activeBook, setActiveBook] = useState(startIndex);
  const [quick, setQuick] = useState<{ book: BookSummary; rect: DOMRect } | null>(null);

  // Shelf tabs: in kitaabon ki categories (sabse zyada wali pehle, max 4).
  const tabs = useMemo(() => {
    const counts = new Map<string, { name: string; slug: string; count: number; first: number }>();
    books.forEach((book, index) => {
      const entry = counts.get(book.category.slug);
      if (entry) entry.count += 1;
      else counts.set(book.category.slug, { name: shortName(book.category.name), slug: book.category.slug, count: 1, first: index });
    });
    return [...counts.values()].sort((a, b) => b.count - a.count || a.first - b.first).slice(0, 4).sort((a, b) => a.first - b.first);
  }, [books]);

  // ── Helpers ──
  const measure = useCallback(() => {
    const state = m.current;
    const H = probeRef.current?.getBoundingClientRect().height ?? 400;
    state.size = shelfSize(H);
    state.W = sectionRef.current?.getBoundingClientRect().width ?? window.innerWidth;
    stageRef.current?.style.setProperty("--ws", `${state.size.ws}px`);
    stageRef.current?.style.setProperty("--d", `${state.size.d}px`);
    stageRef.current?.style.setProperty("--h", `${H}px`);
  }, []);

  const moveIndicator = useCallback((slug: string | null) => {
    const indicator = indicatorRef.current;
    const tab = slug ? tabsRef.current?.querySelector<HTMLElement>(`[data-slug="${slug}"]`) : null;
    tabsRef.current?.querySelectorAll<HTMLElement>("[data-slug]").forEach((el) => el.toggleAttribute("data-active", el === tab));
    if (!indicator) return;
    if (!tab) {
      indicator.style.width = "0px";
      return;
    }
    indicator.style.width = `${tab.offsetWidth}px`;
    indicator.style.transform = `translateX(${tab.offsetLeft}px)`;
  }, []);

  /** Caption ki ek line badlo: naya text mask ke andar slide hota hai, purana bahar. */
  const swapLine = useCallback((mask: HTMLElement | null, content: string, dir: number, instant: boolean) => {
    if (!mask) return;
    const next = document.createElement("span");
    next.className = "block whitespace-nowrap overflow-hidden text-ellipsis";
    next.textContent = content;
    const old = [...mask.children].filter((child) => !(child as HTMLElement).dataset.leaving) as HTMLElement[];
    if (old.length > 0) next.style.cssText = "position:absolute;inset:0";
    mask.appendChild(next);
    if (instant) {
      old.forEach((child) => child.remove());
      next.style.cssText = "";
      return;
    }
    next.animate([{ transform: `translateY(${dir * 105}%)` }, { transform: "translateY(0)" }], { duration: 650, easing: EASE, fill: "both" });
    old.forEach((child) => {
      child.dataset.leaving = "1";
      child.style.cssText = "position:absolute;inset:0";
      const anim = child.animate([{ transform: getComputedStyle(child).transform === "none" ? "translateY(0)" : getComputedStyle(child).transform }, { transform: `translateY(${-dir * 105}%)` }], {
        duration: 650,
        easing: EASE,
        fill: "both",
      });
      anim.onfinish = () => {
        child.remove();
        // Akela bacha span normal flow mein aa jaaye (mask ki height sahi rahe).
        if (mask.children.length === 1) (mask.children[0] as HTMLElement).style.cssText = "";
      };
    });
  }, []);

  const showCaption = useCallback(
    (index: number, dir: number) => {
      const book = books[index];
      if (!book) return;
      const instant = m.current.reduce;
      swapLine(titleMask.current, book.title, dir, instant);
      swapLine(subMask.current, `${book.authorName} / ${book.category.name}`, dir, instant);
      swapLine(priceMask.current, book.discountPercent > 0 ? `${formatINR(book.sellingPrice)}   MRP ${formatINR(book.mrp)}` : formatINR(book.sellingPrice), dir, instant);
      moveIndicator(book.category.slug);
    },
    [books, moveIndicator, swapLine],
  );

  const goBy = useCallback((step: number) => {
    const state = m.current;
    state.T = Math.round(state.T) + step;
  }, []);

  const openQuick = useCallback(() => {
    const state = m.current;
    if (state.open) return;
    // Shelf jis kitaab par abhi hai wahin ruk jaaye — wahi kholo.
    state.T = Math.round(state.s);
    const v = (((Math.round(state.s) % total) + total) % total);
    const cover = tapeRefs.current[v]?.querySelector<HTMLElement>("[data-face=cover]");
    const book = books[v % n];
    if (!cover || !book) return;
    state.open = true;
    setQuick({ book, rect: cover.getBoundingClientRect() });
  }, [books, n, total]);

  const closeQuick = useCallback(() => {
    m.current.open = false;
    setQuick(null);
  }, []);

  const jumpToCategory = useCallback(
    (slug: string) => {
      const state = m.current;
      let best = 0;
      let bestDist = Infinity;
      for (let v = 0; v < total; v += 1) {
        if (books[v % n]?.category.slug !== slug) continue;
        const r = wrap(v - state.T, total);
        if (Math.abs(r) < bestDist) {
          bestDist = Math.abs(r);
          best = r;
        }
      }
      state.T = Math.round(state.T + best);
    },
    [books, n, total],
  );

  // ── Frame loop + inputs ──
  useEffect(() => {
    const state = m.current;
    state.reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    measure();
    showCaption(startIndex, 1);
    state.active = startIndex;

    // Sheets/covers pehle se load (pehli turn par khaali face na dikhe).
    books.forEach((book) => {
      if (book.coverImageUrl) {
        const img = new Image();
        img.src = book.coverImageUrl;
      }
    });

    let raf = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { size } = state;
      const { H, d } = size;
      const section = sectionRef.current;
      const shelfBox = shelfRef.current?.getBoundingClientRect();
      if (!section || !shelfBox) {
        raf = requestAnimationFrame(frame);
        return;
      }

      // 1. Shelf spring
      const k = state.reduce ? 1e3 : state.dragging ? 18 : 5.2;
      state.s += (state.T - state.s) * expDecay(k, dt);
      if (Math.abs(state.T - state.s) < 1e-4) state.s = state.T;
      if (Math.abs(state.s) > total * 4) {
        const shift = Math.trunc(state.s / total) * total;
        state.s -= shift;
        state.T -= shift;
      }

      // 2. Active kitaab badli? caption swap
      const active = (((Math.round(state.s) % n) + n) % n);
      if (active !== state.active) {
        const dir = Math.sign(state.T - state.s) || 1;
        showCaption(active, dir);
        state.active = active;
        setActiveBook(active);
      }

      // 3. Cursor aur tilt
      const centreX = shelfBox.left + shelfBox.width / 2;
      const centreY = shelfBox.top + shelfBox.height / 2;
      const settled = Math.abs(state.T - state.s) < 0.3;
      state.onCover = !state.open && settled && state.inside && Math.abs(state.mx - centreX) < 0.55 * d && Math.abs(state.my - centreY) < 0.55 * H;
      let tiltYTarget = 0;
      let tiltXTarget = 0;
      if (!state.reduce) {
        if (state.onCover) {
          tiltYTarget = ((state.mx - centreX) / (0.55 * d)) * 9;
          tiltXTarget = (-(state.my - centreY) / (H / 2)) * 6;
        } else if (state.inside) {
          tiltYTarget = ((state.mx - centreX) / state.W) * 5;
        }
      }
      state.tiltY += (tiltYTarget - state.tiltY) * expDecay(7, dt);
      state.tiltX += (tiltXTarget - state.tiltX) * expDecay(7, dt);

      // 4. Har kitaab ki jagah
      const limit = state.W / 2 + 1.5 * d;
      for (let v = 0; v < total; v += 1) {
        const tape = tapeRefs.current[v];
        if (!tape) continue;
        const r = wrap(v - state.s, total);
        const x = shelfX(r, size);
        if (Math.abs(x) > limit) {
          tape.style.visibility = "hidden";
          continue;
        }
        tape.style.visibility = "visible";
        const liftTarget = state.hover === v && Math.abs(r) > 0.5 ? 1 : 0;
        state.lift[v] = (state.lift[v] ?? 0) + (liftTarget - (state.lift[v] ?? 0)) * (state.reduce ? 1 : expDecay(12, dt));
        const lift = state.lift[v] ?? 0;
        const o = smoothstep(Math.max(0, 1 - Math.abs(r)));
        const ry = -90 * o + state.tiltY * o;
        const rx = state.tiltX * o;
        const rz = -4.5 * o;
        const z = o * 0.2 * H;
        const y = -o * 0.025 * H - lift * 0.045 * H;
        tape.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotateZ(${rz}deg) rotateX(${rx}deg) rotateY(${ry}deg)`;
        tape.style.zIndex = String(Math.round(100 - Math.abs(r) * 4));
        tape.style.setProperty("--shade-sp", String(o * 0.55));
        tape.style.setProperty("--shade-cv", String((1 - o) * 0.5));
      }

      // 5. Quick-view ring (cover ke neeche-baayein kone par)
      const ring = ringRef.current;
      if (ring) {
        const scale = state.open ? 0 : smoothstep(Math.max(0, 1 - Math.abs(state.T - state.s) * 3));
        ring.style.transform = `translate(-50%, -50%) scale(${scale})`;
        ring.style.left = `calc(50% - ${0.5 * d + 6}px)`;
        ring.style.top = `${shelfBox.top - section.getBoundingClientRect().top + shelfBox.height / 2 + 0.36 * H}px`;
      }

      // 6. Custom cursor
      const cursor = cursorRef.current;
      if (cursor && finePointer) {
        const follow = expDecay(16, dt);
        state.cx = state.cx < -1e3 ? state.mx : state.cx + (state.mx - state.cx) * follow;
        state.cy = state.cy < -1e3 ? state.my : state.cy + (state.my - state.cy) * follow;
        cursor.style.transform = `translate3d(${state.cx}px, ${state.cy}px, 0)`;
        const mode = !state.inside || state.open ? "hidden" : state.onCover ? "open" : state.overBtn ? "btn" : state.hover >= 0 ? "spine" : "default";
        if (cursor.dataset.mode !== mode) cursor.dataset.mode = mode;
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    // ── Inputs ──
    const section = sectionRef.current;
    const shelf = shelfRef.current;
    if (!section || !shelf) return;

    const onMove = (event: PointerEvent) => {
      state.mx = event.clientX;
      state.my = event.clientY;
      const target = event.target as HTMLElement;
      state.overBtn = Boolean(target.closest("button, a")) && !shelf.contains(target);
      if (state.pointerDown) {
        const dx = event.clientX - state.downX;
        if (!state.dragging && Math.abs(dx) > 5) {
          state.dragging = true;
          state.moved = true;
          shelf.setPointerCapture(event.pointerId);
        }
        if (state.dragging) state.T = state.downT - dx / (state.size.ws + state.size.gap);
      }
    };
    const onEnter = () => {
      state.inside = true;
    };
    const onLeave = () => {
      state.inside = false;
      state.hover = -1;
    };
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      state.pointerDown = true;
      state.moved = false;
      state.downX = event.clientX;
      state.downT = state.T;
    };
    const onUp = (event: PointerEvent) => {
      if (!state.pointerDown) return;
      state.pointerDown = false;
      if (state.dragging) {
        state.dragging = false;
        state.T = Math.round(state.T);
        return;
      }
      // Click: kis kitaab par?
      // Browser ka 3D hit-test (event.target) bharosemand nahi hai, isliye kitaab ko uski
      // screen-position se dhoondhte hain; kai mile to shelf ke beech wali sabse paas ki.
      let v = -1;
      let nearest = Infinity;
      tapeRefs.current.forEach((tape, index) => {
        if (!tape || tape.style.visibility === "hidden") return;
        for (const face of Array.from(tape.children)) {
          const box = face.getBoundingClientRect();
          if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) continue;
          const distance = Math.abs(wrap(index - state.s, total));
          if (distance < nearest) {
            nearest = distance;
            v = index;
          }
        }
      });
      if (v < 0) return;
      const r = wrap(v - state.s, total);
      if (Math.abs(r) < 0.5) openQuick();
      else state.T = Math.round(state.T + r);
    };
    const onCancel = () => {
      state.pointerDown = false;
      if (state.dragging) {
        state.dragging = false;
        state.T = Math.round(state.T);
      }
    };
    // Sirf sideways scroll (trackpad / shift+wheel) shelf chalata hai — normal scroll page ka hai.
    const onWheel = (event: WheelEvent) => {
      if (state.open || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      state.T += (event.deltaX / (state.size.ws + state.size.gap)) * 0.5;
      if (state.wheelTimer) clearTimeout(state.wheelTimer);
      state.wheelTimer = setTimeout(() => {
        state.T = Math.round(state.T);
      }, 160);
    };

    let inView = false;
    const observer = new IntersectionObserver(([entry]) => (inView = (entry?.intersectionRatio ?? 0) >= 0.5), { threshold: [0, 0.5, 1] });
    observer.observe(section);
    const onKey = (event: KeyboardEvent) => {
      if (state.open || !inView) return;
      const tag = (event.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (event.key === "ArrowRight") goBy(1);
      else if (event.key === "ArrowLeft") goBy(-1);
      else if (event.key === "Enter" && event.target === document.body) openQuick();
    };

    section.addEventListener("pointermove", onMove);
    section.addEventListener("pointerenter", onEnter);
    section.addEventListener("pointerleave", onLeave);
    shelf.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    shelf.addEventListener("pointercancel", onCancel);
    shelf.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    const onResize = () => {
      measure();
      moveIndicator(books[state.active]?.category.slug ?? null);
    };
    window.addEventListener("resize", onResize);
    // Font load hone ke baad tabs ki chaudai badalti hai — indicator dobara naapo.
    const tabsObserver = new ResizeObserver(() => moveIndicator(books[state.active]?.category.slug ?? null));
    tabsRef.current?.querySelectorAll("button, a").forEach((el) => tabsObserver.observe(el));

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      tabsObserver.disconnect();
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerenter", onEnter);
      section.removeEventListener("pointerleave", onLeave);
      shelf.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      shelf.removeEventListener("pointercancel", onCancel);
      shelf.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [books, goBy, measure, moveIndicator, n, openQuick, showCaption, startIndex, total]);

  const current = books[activeBook];

  return (
    <section
      ref={sectionRef}
      aria-label="Bestseller shelf"
      className={cn(
        "relative isolate h-[calc(100svh-7rem)] min-h-[620px] max-h-[960px] overflow-hidden [--H:min(42vh,29vw,420px)] max-md:min-h-[600px] max-md:[--H:min(58vw,36svh)]",
        // Asli cursor sirf tab chhupao jab hamara ring cursor dikh raha ho. Quick view khula ho to
        // ring cursor chhupa hota hai — tab asli cursor wapas chahiye, warna sheet par kuch nahi dikhta.
        !quick && "[@media(pointer:fine)]:cursor-none [@media(pointer:fine)]:[&_*]:cursor-none",
      )}
    >
      <HeroBackdrop />
      <div ref={probeRef} aria-hidden className="pointer-events-none absolute -left-[9999px] h-[var(--H)] w-px" />

      {/* Heading + shelf tabs (shelf ke upar) */}
      <div className="absolute inset-x-0 top-[calc(50%-var(--H)/2-9.5rem)] flex flex-col items-center gap-5 px-5 max-md:top-[calc(50%-var(--H)/2-8.5rem)]">
        <h1 className="text-center text-[clamp(1.9rem,3.6vw,3rem)] leading-none text-night">Pull a book off the shelf.</h1>
        <nav aria-label="Shelves" className="max-w-full overflow-x-auto scrollbar-none">
          <div ref={tabsRef} className="relative flex">
            <span ref={indicatorRef} aria-hidden className="absolute inset-y-0 left-0 w-0 bg-pine transition-[width,transform] duration-[600ms] ease-[var(--ease-vasari)]" />
            {tabs.map((tab) => (
              <button
                key={tab.slug}
                type="button"
                data-slug={tab.slug}
                onClick={() => jumpToCategory(tab.slug)}
                className="lbl relative -ml-px inline-flex h-[23px] items-center whitespace-nowrap border border-night/85 px-[11px] text-night transition-colors duration-[450ms] first:ml-0 data-[active]:text-paper max-md:px-[7px] max-md:text-[9px]"
              >
                {tab.name}
              </button>
            ))}
            <Link href="/shop?sort=popularity" className="lbl relative -ml-px inline-flex h-[23px] items-center whitespace-nowrap border border-night/85 px-[11px] text-night hover:bg-night/5 max-md:px-[7px] max-md:text-[9px]">
              All
            </Link>
          </div>
        </nav>
      </div>

      {/* Shelf */}
      <div
        ref={shelfRef}
        data-lenis-prevent-horizontal // sideways scroll shelf ka hai, smooth-scroll (Lenis) ise na chhede
        className="absolute inset-x-0 top-[calc(50%-var(--H)/2-40px)] h-[calc(var(--H)+80px)] touch-pan-y select-none [perspective:2200px] [perspective-origin:50%_50%]"
      >
        <div ref={stageRef} className="absolute top-1/2 left-1/2 [transform-style:preserve-3d]">
          {Array.from({ length: total }, (_, v) => {
            const book = books[v % n];
            if (!book) return null;
            const cloth = CLOTH[(v % n) % CLOTH.length] ?? "#1E3A2E";
            const light = LIGHT_CLOTH.has(cloth);
            return (
              <div
                key={v}
                ref={(el) => {
                  tapeRefs.current[v] = el;
                }}
                data-v={v}
                aria-hidden
                onPointerEnter={() => (m.current.hover = v)}
                onPointerLeave={() => m.current.hover === v && (m.current.hover = -1)}
                className="absolute top-0 left-0 size-0 [transform-style:preserve-3d] will-change-transform"
                style={{ visibility: "hidden" }}
              >
                {/* Jild (spine) — dabbe ka saamne wala hissa */}
                <div
                  className="absolute top-[calc(var(--h)/-2)] left-[calc(var(--ws)/-2)] flex h-[var(--h)] w-[var(--ws)] flex-col items-center overflow-hidden rounded-[2px] [backface-visibility:hidden] [transform:translateZ(calc(var(--d)/2))]"
                  style={{ backgroundColor: cloth, color: light ? "#0F1F17" : "#F1F2EA" }}
                >
                  {book.coverImageUrl && (
                    <div className="h-[19%] w-full shrink-0 bg-cover bg-center opacity-90 grayscale-[0.25]" style={{ backgroundImage: `url("${book.coverImageUrl.replace(/-L\.jpg$/, "-M.jpg")}")` }} />
                  )}
                  <span className="mt-[9%] min-h-0 flex-1 overflow-hidden font-serif text-[calc(var(--ws)*0.34)] leading-none [writing-mode:vertical-rl]">{book.title}</span>
                  <span className="mt-2 mb-[7%] max-h-[22%] overflow-hidden text-[calc(var(--ws)*0.17)] font-semibold tracking-[0.12em] uppercase opacity-75 [writing-mode:vertical-rl]">{book.authorName.split(",")[0]}</span>
                  <span className="mb-[6%] grid size-[calc(var(--ws)*0.5)] place-items-center border border-current text-[calc(var(--ws)*0.18)] font-semibold">BB</span>
                  <span className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/25 via-white/5 to-black/20" />
                  <span className="pointer-events-none absolute inset-0 bg-black [opacity:var(--shade-sp,0)]" />
                </div>
                {/* Cover — dabbe ki daayein side; active hone par saamne ghoom jaati hai */}
                <div
                  data-face="cover"
                  className="absolute top-[calc(var(--h)/-2)] left-[calc(var(--d)/-2)] h-[var(--h)] w-[var(--d)] overflow-hidden rounded-[2px] bg-linen shadow-[0_30px_60px_-28px_rgba(15,31,23,.6)] [backface-visibility:hidden] [transform:rotateY(90deg)_translateZ(calc(var(--ws)/2))]"
                >
                  {book.coverImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={book.coverImageUrl} alt="" draggable={false} className="size-full object-cover" />
                  ) : (
                    <div className="flex size-full items-end bg-pine p-4 font-serif text-lg text-paper">{book.title}</div>
                  )}
                  <span className="pointer-events-none absolute inset-y-0 left-0 w-[6%] bg-gradient-to-r from-black/30 via-white/10 to-transparent" />
                  <span className="pointer-events-none absolute inset-0 bg-black [opacity:var(--shade-cv,0)]" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick-view ring */}
      <button
        ref={ringRef}
        type="button"
        onClick={openQuick}
        aria-label={current ? `Quick view: ${current.title}` : "Quick view"}
        className="absolute z-[150] grid size-[42px] place-items-center rounded-full border border-pine bg-paper/80 text-pine backdrop-blur-sm transition-colors hover:bg-pine hover:text-paper"
        style={{ transform: "translate(-50%,-50%) scale(0)" }}
      >
        <svg viewBox="0 0 12 12" className="ml-0.5 size-3" aria-hidden>
          <path d="M2 1.2 L10.5 6 L2 10.8 Z" fill="currentColor" />
        </svg>
      </button>

      {/* Caption */}
      <div aria-live="polite" className="pointer-events-none absolute inset-x-0 top-[calc(50%+var(--H)/2+28px)] flex flex-col items-center gap-[9px] px-16">
        <div ref={titleMask} className="relative w-[min(92vw,760px)] overflow-hidden text-center font-serif text-[31px] leading-[1.15] tracking-[-0.01em] text-night max-md:text-[23px]" />
        <div ref={subMask} className="lbl relative w-[min(92vw,760px)] overflow-hidden text-center !font-medium text-moss" />
        <div ref={priceMask} className="relative w-[min(92vw,760px)] overflow-hidden text-center text-[12px] font-medium tracking-[0.08em] whitespace-pre text-olive" />
        {current && (
          <Link href={`/books/${current.id}`} className="lbl pointer-events-auto mt-2 inline-flex h-[23px] items-center border border-night/85 px-[11px] text-night hover:bg-night hover:text-paper">
            Book details
          </Link>
        )}
      </div>

      {/* Arrows */}
      <ArrowButton side="left" onClick={() => goBy(-1)} />
      <ArrowButton side="right" onClick={() => goBy(1)} />

      {/* Custom cursor (sirf mouse par) */}
      <div
        ref={cursorRef}
        aria-hidden
        data-mode="hidden"
        className="group/cursor pointer-events-none fixed top-0 left-0 z-[100] -mt-[29px] -ml-[29px] hidden size-[58px] [@media(pointer:fine)]:block"
      >
        <span className="absolute inset-0 rounded-full border-[1.5px] border-night transition-[transform,background-color,border-color] duration-500 ease-[var(--ease-vasari)] group-data-[mode=btn]/cursor:scale-[.55] group-data-[mode=hidden]/cursor:scale-0 group-data-[mode=open]/cursor:scale-[1.75] group-data-[mode=open]/cursor:border-pine group-data-[mode=open]/cursor:bg-pine group-data-[mode=spine]/cursor:scale-[.72]" />
        <span className="absolute top-1/2 left-1/2 -mt-[3px] -ml-[3px] size-[6px] rounded-full bg-night transition-transform duration-[400ms] group-data-[mode=btn]/cursor:scale-0 group-data-[mode=hidden]/cursor:scale-0 group-data-[mode=open]/cursor:scale-0" />
        <span className="absolute inset-0 grid scale-0 place-items-center text-center text-[10px] leading-[1.25] font-semibold tracking-[0.1em] text-paper transition-transform duration-[450ms] ease-[var(--ease-vasari)] group-data-[mode=open]/cursor:scale-100">
          OPEN
          <br />
          देखें
        </span>
      </div>

      {quick && <QuickViewSheet book={quick.book} fromRect={quick.rect} onClose={closeQuick} />}
    </section>
  );
}

function ArrowButton({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "left" ? "Previous book" : "Next book"}
      className={cn(
        "absolute top-[calc(50%+var(--H)/2+34px)] grid size-11 max-md:top-[calc(50%+var(--H)/2+108px)] place-items-center text-night transition-transform hover:scale-110",
        side === "left" ? "left-5 max-md:left-1.5" : "right-5 max-md:right-1.5",
      )}
    >
      <svg viewBox="0 0 18 10" className="h-[10px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden>
        {side === "left" ? <path d="M5 1 L1 5 L5 9 M1 5 H17" /> : <path d="M13 1 L17 5 L13 9 M17 5 H1" />}
      </svg>
    </button>
  );
}

/** "Self-Help & Personal Development" -> "Self-Help" (tab mein chhota naam). */
function shortName(name: string) {
  return name.split(/\s*(?:&|,)\s*/)[0] ?? name;
}
