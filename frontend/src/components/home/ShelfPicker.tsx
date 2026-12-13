"use client";

/**
 * "Pick a shelf" — Stride prompt ke hero carousel ka BooksBin version.
 *
 * - Har category ek 3D arc par khadi hai, apni sabse popular kitaab ke cover ke roop mein.
 *   Beech wali sabse badi; door wali chhoti, jhuki hui aur peeche.
 * - Category badalne par uska rang beech wale cover ke peeche se ek naram-kinare wale gol
 *   ghere (feathered circle) mein phailta hai.
 * - Naam ke letters upar uthte hain, outline number (01–12) crossfade hota hai.
 * - Drag (flick par aage tak), cover click, → button, ← → keys, aur autoplay (3.2s).
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BookSummary, Category } from "@/types/api";

export interface ShelfPick {
  category: Category;
  book: BookSummary | null;
}

// Palette se har shelf ka rang, aur us par padhne layak text ka rang.
const COLOURS: { bg: string; ink: string; soft: string }[] = [
  { bg: "#1E3A2E", ink: "#F1F2EA", soft: "rgba(241,242,234,.72)" },
  { bg: "#6B7F67", ink: "#0F1F17", soft: "rgba(15,31,23,.72)" },
  { bg: "#3E5A3F", ink: "#F1F2EA", soft: "rgba(241,242,234,.72)" },
  { bg: "#C7CBB8", ink: "#0F1F17", soft: "rgba(15,31,23,.7)" },
  { bg: "#3D4337", ink: "#F1F2EA", soft: "rgba(241,242,234,.72)" },
  { bg: "#0F1F17", ink: "#C7CBB8", soft: "rgba(199,203,184,.75)" },
];

// Arc ke slots (Stride table, units of u): |k| -> dx, dy, height, rz, ry
const SLOTS = [
  [0, 0, 430, 0, 0],
  [245, 24, 330, 4, 16],
  [452, 44, 312, 8, 26],
  [660, 80, 296, 12, 34],
  [860, 118, 280, 15, 40],
] as const;

const GLIDE = [0.25, 0.75, 0.2, 1] as const;
const COPIES = 3;

/** cubic-bezier(x1,y1,x2,y2) ko t par solve karna (frame-by-frame tween ke liye). */
function bezier([x1, y1, x2, y2]: readonly [number, number, number, number], t: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  let u = t;
  for (let i = 0; i < 6; i += 1) {
    const x = ((ax * u + bx) * u + cx) * u - t;
    const dx = (3 * ax * u + 2 * bx) * u + cx;
    if (Math.abs(dx) < 1e-6) break;
    u -= x / dx;
  }
  u = Math.min(1, Math.max(0, u));
  return ((ay * u + by) * u + cy) * u;
}

function slot(k: number) {
  const a = Math.min(4, Math.abs(k));
  const i = Math.floor(a);
  const f = a - i;
  const lo = SLOTS[i] ?? SLOTS[4];
  const hi = SLOTS[Math.min(4, i + 1)] ?? SLOTS[4];
  const lerp = (n: 0 | 1 | 2 | 3 | 4) => lo[n] + (hi[n] - lo[n]) * f;
  const sign = Math.sign(k) || 1;
  return { dx: sign * lerp(0), dy: lerp(1), h: lerp(2), rz: sign * lerp(3), ry: -sign * lerp(4) };
}

const wrapN = (value: number, n: number) => ((((value + n / 2) % n) + n) % n) - n / 2;

export function ShelfPicker({ picks }: { picks: ShelfPick[] }) {
  const n = picks.length;
  const total = n * COPIES;
  const sectionRef = useRef<HTMLElement>(null);
  const arcRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const revealRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);

  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(true);
  const [colour, setColour] = useState(COLOURS[0] ?? { bg: "#1E3A2E", ink: "#F1F2EA", soft: "#C7CBB8" });

  const m = useRef({
    pos: n, // middle copy
    target: n,
    tween: null as null | { from: number; to: number; start: number; dur: number },
    reveal: null as null | { start: number; colour: (typeof COLOURS)[number] },
    revealArmed: null as null | { at: number; colour: (typeof COLOURS)[number] },
    dragging: false,
    down: false,
    downX: 0,
    pos0: 0,
    lastX: 0,
    lastT: 0,
    vel: 0,
    moved: false,
    u: 1,
    inView: false,
    reduce: false,
    shown: 0,
    lastInteract: 0,
  });

  const colourFor = useCallback((i: number) => COLOURS[((i % COLOURS.length) + COLOURS.length) % COLOURS.length] ?? COLOURS[0]!, []);

  /** Naam ke letters: purane upar jaakar gaayab, naye neeche se uthte hain. */
  const swapTitle = useCallback((name: string, dir: number) => {
    const title = titleRef.current;
    if (!title) return;
    const reduce = m.current.reduce;
    const oldWords = [...title.children] as HTMLElement[];
    oldWords.forEach((word) => {
      word.style.position = "absolute";
      word.style.inset = "0";
      [...word.querySelectorAll<HTMLElement>("[data-ch]")].forEach((ch, i) => {
        ch.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: `translateY(${-110 * dir}%)`, opacity: 0 }], {
          duration: reduce ? 1 : 300,
          delay: reduce ? 0 : i * 11,
          easing: "cubic-bezier(.45,0,.75,.3)",
          fill: "both",
        });
      });
      setTimeout(() => word.remove(), reduce ? 0 : 700);
    });
    const line = document.createElement("span");
    line.className = "block";
    let letter = 0;
    name.split(" ").forEach((word, wi) => {
      const w = document.createElement("span");
      w.className = "inline-block whitespace-nowrap overflow-hidden align-bottom pb-[0.08em]";
      for (const ch of word) {
        const span = document.createElement("span");
        span.dataset.ch = "";
        span.className = "inline-block";
        span.textContent = ch;
        span.animate([{ transform: `translateY(${110 * dir}%)`, opacity: 0 }, { transform: "translateY(0)", opacity: 1 }], {
          duration: reduce ? 1 : 620,
          delay: reduce ? 0 : 120 + letter * 22,
          easing: "cubic-bezier(.22,1,.36,1)",
          fill: "both",
        });
        letter += 1;
        w.appendChild(span);
      }
      line.appendChild(w);
      if (wi < name.split(" ").length - 1) line.appendChild(document.createTextNode(" "));
    });
    title.appendChild(line);
  }, []);

  const swapCount = useCallback((text: string) => {
    const count = countRef.current;
    if (!count) return;
    if (m.current.reduce) {
      count.textContent = text;
      return;
    }
    count.animate([{ translate: "0 0", opacity: 1 }, { translate: "0 -10px", opacity: 0 }], { duration: 220, easing: "cubic-bezier(.5,0,.75,0)", fill: "forwards" });
    setTimeout(() => {
      count.textContent = text;
      count.animate([{ translate: "0 14px", opacity: 0 }, { translate: "0 0", opacity: 1 }], { duration: 380, easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" });
    }, 280);
  }, []);

  const finishReveal = useCallback(() => {
    const state = m.current;
    const reveal = revealRef.current;
    if (state.reveal) setColour(state.reveal.colour);
    state.reveal = null;
    if (reveal) {
      reveal.style.background = "transparent";
      reveal.style.maskImage = "";
      reveal.style.webkitMaskImage = "";
    }
  }, []);

  const goTo = useCallback(
    (to: number) => {
      const state = m.current;
      if (state.reveal) finishReveal();
      const from = state.pos;
      const slots = Math.abs(to - from);
      state.target = to;
      state.tween = { from, to, start: performance.now(), dur: state.reduce ? 1 : 650 + Math.max(0, slots - 1) * 160 };
      const pick = ((Math.round(to) % n) + n) % n;
      if (pick !== state.shown) {
        const dir = Math.sign(to - from) || 1;
        state.shown = pick;
        const next = colourFor(pick);
        // 12% slide ke baad rang ka gola shuru
        state.revealArmed = { at: performance.now() + (state.reduce ? 0 : 0.12 * state.tween.dur), colour: next };
        const name = picks[pick]?.category.name ?? "";
        swapTitle(name, dir);
        swapCount(String(pick + 1).padStart(2, "0"));
        setIndex(pick);
      }
    },
    [colourFor, finishReveal, n, picks, swapCount, swapTitle],
  );

  // Autoplay: 3.2s tak koi interaction nahi -> agla shelf (sirf jab section 60% dikh raha ho).
  useEffect(() => {
    if (!auto) return;
    m.current.lastInteract = performance.now();
    const timer = setInterval(() => {
      const state = m.current;
      const now = performance.now();
      if (state.inView && !document.hidden && !state.dragging && now - state.lastInteract >= 3200) {
        state.lastInteract = now;
        goTo(Math.round(state.target) + 1);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [auto, goTo]);

  const interact = useCallback(() => {
    m.current.lastInteract = performance.now();
  }, []);

  useEffect(() => {
    const state = m.current;
    state.reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Effect ke andar seedha setState nahi — agle frame mein.
    if (state.reduce) requestAnimationFrame(() => setAuto(false));
    swapTitle(picks[0]?.category.name ?? "", 1);
    if (countRef.current) countRef.current.textContent = "01";

    const section = sectionRef.current;
    const arc = arcRef.current;
    if (!section || !arc) return;

    let raf = 0;
    const frame = (now: number) => {
      const box = section.getBoundingClientRect();
      const vw = box.width;
      const hh = box.height;
      const phone = vw < 820;
      const u = phone ? Math.min(vw / 560, hh / 980) : Math.min(vw / 1440, hh / 900);
      state.u = u;
      const spread = phone ? 1.02 : 1;
      const cx = vw / 2;
      const cy = phone ? hh * 0.4 : hh / 2 - 78 * u;

      // Tween
      if (state.tween && !state.dragging) {
        const t = Math.min(1, (now - state.tween.start) / state.tween.dur);
        state.pos = state.tween.from + (state.tween.to - state.tween.from) * bezier(GLIDE, t);
        if (t >= 1) state.tween = null;
      }

      // Rang ka gola
      if (state.revealArmed && now >= state.revealArmed.at) {
        if (state.reveal) finishReveal();
        state.reveal = { start: now, colour: state.revealArmed.colour };
        state.revealArmed = null;
        if (revealRef.current) revealRef.current.style.background = state.reveal.colour.bg;
      }
      const reveal = revealRef.current;
      if (state.reveal && reveal) {
        const t = Math.min(1, (now - state.reveal.start) / (state.reduce ? 1 : 420));
        const R = 1.45 * Math.hypot(Math.max(cx, vw - cx), Math.max(cy, hh - cy));
        const r = R * bezier(GLIDE, t);
        const f = Math.max(60, 0.35 * r);
        const mask = `radial-gradient(circle at ${cx}px ${cy}px, #000 ${Math.max(0, r - f)}px, transparent ${r}px)`;
        reveal.style.maskImage = mask;
        reveal.style.webkitMaskImage = mask;
        if (t >= 1) finishReveal();
      }

      // Covers on the arc
      for (let v = 0; v < total; v += 1) {
        const item = itemRefs.current[v];
        if (!item) continue;
        const k = wrapN(v - state.pos, total);
        if (Math.abs(k) > 4.2) {
          item.style.visibility = "hidden";
          continue;
        }
        const s = slot(k);
        const bob = state.reduce ? 0 : Math.sin((now / 4600) * Math.PI * 2 + 1.37 * v);
        const h = s.h * u;
        const x = cx + s.dx * u * spread;
        const y = cy + s.dy * u - (0.5 * bob + 0.5) * 9 * u;
        const z = -Math.abs(k) * 34 * u;
        const op = Math.abs(k) <= 3.3 ? 1 : Math.max(0, 1 - (Math.abs(k) - 3.3) / 0.6);
        item.style.visibility = op <= 0.01 ? "hidden" : "visible";
        item.style.opacity = String(op);
        item.style.height = `${h}px`;
        item.style.width = `${h / 1.5}px`;
        item.style.transform = `translate3d(${x - h / 3}px, ${y - h / 2}px, ${z}px) rotateZ(${s.rz + 0.4 * bob}deg) rotateY(${s.ry}deg)`;
        item.style.zIndex = String(100 - Math.round(Math.abs(k) * 10));
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    // ── Drag / click ──
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      state.down = true;
      state.moved = false;
      state.downX = event.clientX;
      state.pos0 = state.pos;
      state.lastX = event.clientX;
      state.lastT = performance.now();
      state.vel = 0;
    };
    const onMove = (event: PointerEvent) => {
      if (!state.down) return;
      const dx = event.clientX - state.downX;
      if (!state.dragging && Math.abs(dx) > 6) {
        state.dragging = true;
        state.moved = true;
        state.tween = null;
        arc.setPointerCapture(event.pointerId);
        document.body.classList.add("select-none");
      }
      if (!state.dragging) return;
      const slotPx = 245 * state.u * (section.getBoundingClientRect().width < 820 ? 1.02 : 1);
      state.pos = state.pos0 - dx / slotPx;
      const now = performance.now();
      const v = -(event.clientX - state.lastX) / slotPx / Math.max(1, now - state.lastT);
      state.vel = state.vel + (v - state.vel) * 0.4;
      state.lastX = event.clientX;
      state.lastT = now;
      interact();
    };
    const release = () => {
      if (!state.down) return;
      state.down = false;
      if (!state.dragging) return;
      state.dragging = false;
      document.body.classList.remove("select-none");
      const to = Math.round(state.pos + Math.max(-2, Math.min(2, state.vel * 220)));
      goTo(to);
      if (state.tween) state.tween.dur = Math.max(380, 650 * Math.min(1, Math.abs(to - state.pos) + 0.35));
    };
    // Drag ke baad wala click link ko na khole
    const onClick = (event: MouseEvent) => {
      if (state.moved) {
        event.preventDefault();
        state.moved = false;
        return;
      }
      const item = (event.target as HTMLElement).closest<HTMLElement>("[data-v]");
      if (!item) return;
      const k = Math.round(wrapN(Number(item.dataset.v) - state.pos, total));
      if (k !== 0) {
        event.preventDefault();
        goTo(Math.round(state.target) + k);
        interact();
      }
    };
    arc.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", release);
    arc.addEventListener("pointercancel", release);
    arc.addEventListener("click", onClick, true);

    const observer = new IntersectionObserver(([entry]) => (state.inView = (entry?.intersectionRatio ?? 0) >= 0.6), { threshold: [0, 0.6, 1] });
    observer.observe(section);
    const onKey = (event: KeyboardEvent) => {
      if (!state.inView) return;
      const tag = (event.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (event.key === "ArrowRight") goTo(Math.round(state.target) + 1);
      else if (event.key === "ArrowLeft") goTo(Math.round(state.target) - 1);
      else return;
      interact();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      arc.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", release);
      arc.removeEventListener("pointercancel", release);
      arc.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [finishReveal, goTo, interact, picks, swapTitle, total]);

  const current = picks[index];

  return (
    <section
      ref={sectionRef}
      aria-label="Pick a shelf"
      className="relative isolate h-[100svh] min-h-[640px] max-h-[1000px] overflow-hidden transition-colors duration-0"
      style={{ backgroundColor: colour.bg, color: colour.ink }}
    >
      {/* Naya rang yahan se phailta hai */}
      <div ref={revealRef} aria-hidden className="absolute inset-0" />
      {/* Gol dhaariyan */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-[41%] left-1/2 size-[min(2200px,190vw)] -translate-x-1/2 -translate-y-1/2 [mask-image:radial-gradient(circle,#000_0_22%,rgba(0,0,0,.55)_34%,transparent_52%)]"
        style={{ backgroundImage: "repeating-radial-gradient(circle, rgba(255,255,255,.12) 0, rgba(255,255,255,.02) 2.6vw, rgba(255,255,255,.12) 5.2vw)" }}
      />

      {/* Upar ka label */}
      <div className="absolute top-[6.5rem] left-6 z-[110] sm:left-10 max-md:top-[5.25rem]">
        <p className="lbl" style={{ color: colour.soft }}>
          Shelves / शेल्फ
        </p>
        <h2 className="mt-2 font-serif text-[clamp(1.8rem,3vw,2.6rem)] leading-none" style={{ color: colour.ink }}>
          Pick a shelf.
        </h2>
      </div>

      {/* Outline counter */}
      <span
        ref={countRef}
        aria-hidden
        className="absolute top-[calc(50%+min(15vw,24vh))] right-[2vw] font-sans text-[min(14vw,22vh)] leading-none font-bold [-webkit-text-stroke:1.5px_currentColor] [color:transparent] max-md:top-[5.5rem] max-md:right-4 max-md:text-[56px]"
        style={{ WebkitTextStrokeColor: colour.soft }}
      />

      {/* 3D arc */}
      <div ref={arcRef} className="absolute inset-0 cursor-grab touch-pan-y select-none [perspective:1600px] active:cursor-grabbing">
        {Array.from({ length: total }, (_, v) => {
          const pick = picks[v % n];
          if (!pick) return null;
          return (
            <Link
              key={v}
              href={`/shop?category=${pick.category.slug}`}
              ref={(el) => {
                itemRefs.current[v] = el;
              }}
              data-v={v}
              draggable={false}
              tabIndex={-1}
              aria-hidden
              className="absolute top-0 left-0 block overflow-hidden rounded-[4px] shadow-[0_28px_40px_-22px_rgba(0,0,0,.6)] will-change-transform"
              style={{ visibility: "hidden" }}
            >
              {pick.book?.coverImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={pick.book.coverImageUrl} alt="" draggable={false} className="size-full object-cover" />
              ) : (
                <span className="flex size-full items-end bg-night p-3 font-serif text-paper">{pick.category.name}</span>
              )}
              <span className="pointer-events-none absolute inset-y-0 left-0 w-[6%] bg-gradient-to-r from-black/30 to-transparent" />
            </Link>
          );
        })}
      </div>

      {/* Next button */}
      <button
        type="button"
        onClick={() => {
          goTo(Math.round(m.current.target) + 1);
          interact();
        }}
        aria-label="Next shelf"
        className="group absolute top-[calc(50%+min(13vw,21vh))] left-1/2 z-[110] grid size-[52px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-paper text-night shadow-[0_6px_20px_rgba(15,31,23,.18)] transition-transform hover:scale-[1.08] active:scale-[.94] max-md:top-[64%]"
      >
        <svg viewBox="0 0 18 18" className="size-[18px] transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3 9h12M10 4l5 5-5 5" />
        </svg>
      </button>

      {/* Naam + link */}
      <div className="pointer-events-none absolute inset-x-0 top-[calc(50%+min(18vw,29vh))] z-[110] flex flex-col items-center px-5 text-center max-md:top-auto max-md:bottom-[calc(96px+env(safe-area-inset-bottom))]">
        <h3
          ref={titleRef}
          aria-live="polite"
          className="relative max-w-[min(64vw,860px)] font-serif text-[clamp(2rem,4.4vw,4.6rem)] leading-[1.02] tracking-[-0.02em] text-balance max-md:max-w-[92vw]"
          style={{ color: colour.ink }}
        />
        {current && (
          <Link
            href={`/shop?category=${current.category.slug}`}
            className="lbl pointer-events-auto mt-5 inline-flex h-[26px] items-center border px-3"
            style={{ borderColor: colour.soft, color: colour.ink }}
          >
            Browse {current.category.bookCount} books
          </Link>
        )}
      </div>

      {/* Autoplay */}
      <button
        type="button"
        aria-pressed={auto}
        onClick={() => setAuto((on) => !on)}
        className="lbl absolute top-[calc(50%+min(12vw,19vh))] right-[3vw] z-[110] flex items-center gap-2.5 max-md:top-[9.25rem] max-md:right-4"
        style={{ color: colour.ink }}
      >
        <span className="grid size-[26px] place-items-center rounded-full border-[1.3px]" style={{ borderColor: colour.ink }}>
          {auto ? (
            <svg viewBox="0 0 10 10" className="size-2.5" fill="currentColor" aria-hidden>
              <rect x="1.5" y="1" width="2.4" height="8" rx="1" />
              <rect x="6.1" y="1" width="2.4" height="8" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 10 10" className="ml-0.5 size-2.5" fill="currentColor" aria-hidden>
              <path d="M2 1 L9 5 L2 9 Z" />
            </svg>
          )}
        </span>
        Autoplay
      </button>

      {/* Screen reader ke liye seedhi list */}
      <ul className="sr-only">
        {picks.map((pick) => (
          <li key={pick.category.id}>
            <Link href={`/shop?category=${pick.category.slug}`}>
              {pick.category.name} ({pick.category.bookCount} books)
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
