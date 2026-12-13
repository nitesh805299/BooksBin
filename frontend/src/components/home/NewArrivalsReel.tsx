"use client";

/**
 * "New on the shelves" — Reelmark prompt ka curved carousel, video cards ki jagah book covers.
 *
 * - Covers ek silinder ke andar ki tarah mude hue hain: beech wale seedhe aur chhote, kinaare wale
 *   bade aur unka bahari kinara andar wale se lamba (har card ka quad har frame dobara banta hai).
 * - Row dheere-dheere daayein se baayein chalti hai (~50u/sec) aur kabhi khatam nahi hoti.
 * - Drag: pointer ke saath 1:1, chhodne par momentum (har second ~95% kam), phir auto-scroll.
 * - Haath se likhe notes (Caveat) aur arrows jo khud bante hain.
 */
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { BookSummary } from "@/types/api";
import { formatINR } from "@/utils/format";

const PITCH = 196;
const HALF = 706;

export function NewArrivalsReel({ books }: { books: BookSummary[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const n = books.length;

  useEffect(() => {
    const section = sectionRef.current;
    const row = rowRef.current;
    if (!section || !row || n === 0) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const loop = n * PITCH; // poori row ki lambai (units)

    const state = { scroll: 0, vel: 0, down: false, dragging: false, lastX: 0, lastT: 0, startX: 0, moved: false, visible: true };
    let raf = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const box = row.getBoundingClientRect();
      const vw = box.width;
      const phone = vw < 820;
      const u = phone ? vw / 640 : vw / 1440;
      const cx = vw / 2;
      const cy = box.height / 2;

      if (!state.dragging && state.visible) {
        state.scroll += state.vel * dt;
        state.vel *= Math.pow(0.05, dt); // momentum ~95%/sec kam
        if (!reduce) state.scroll += 50 * dt; // auto drift
      }

      for (let i = 0; i < n; i += 1) {
        const card = cardRefs.current[i];
        if (!card) continue;
        // card ka offset beech se (units), loop mein lapeta hua
        let t = i * PITCH - state.scroll;
        t = ((((t + loop / 2) % loop) + loop) % loop) - loop / 2;
        const xU = t * (1 + 0.083 * (t / HALF) ** 2);
        const d = Math.abs(xU) / HALF;
        const wU = 170 + 48 * d * d;
        const leftU = xU - wU / 2;
        const rightU = xU + wU / 2;
        const edgeH = (edge: number) => 280 + 92 * Math.min(1.6, Math.abs(edge) / HALF) ** 2.6;
        const hL = edgeH(leftU) * u;
        const hR = edgeH(rightU) * u;
        const w = wU * u;
        const H = Math.max(hL, hR);
        const x = cx + leftU * u;
        const yMid = cy - 12 * d * d * u;
        if (x > vw + 40 || x + w < -40) {
          card.style.visibility = "hidden";
          continue;
        }
        card.style.visibility = "visible";
        card.style.width = `${w}px`;
        card.style.height = `${H}px`;
        card.style.transform = `translate3d(${x}px, ${yMid - H / 2}px, 0)`;
        card.style.clipPath = `path("${quad(w, H, hL, hR, 15 * u)}")`;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const unitPx = () => {
      const vw = row.getBoundingClientRect().width;
      return vw < 820 ? vw / 640 : vw / 1440;
    };
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      state.down = true;
      state.moved = false;
      state.startX = event.clientX;
      state.lastX = event.clientX;
      state.lastT = performance.now();
      state.vel = 0;
    };
    const onMove = (event: PointerEvent) => {
      if (!state.down) return;
      if (!state.dragging && Math.abs(event.clientX - state.startX) > 5) {
        state.dragging = true;
        state.moved = true;
        row.setPointerCapture(event.pointerId);
      }
      if (!state.dragging) return;
      const now = performance.now();
      const dxU = (event.clientX - state.lastX) / unitPx();
      state.scroll -= dxU;
      const v = -dxU / Math.max(0.001, (now - state.lastT) / 1000);
      state.vel = state.vel * 0.6 + v * 0.4;
      state.lastX = event.clientX;
      state.lastT = now;
    };
    const onUp = () => {
      state.down = false;
      state.dragging = false;
    };
    const onClick = (event: MouseEvent) => {
      if (state.moved) {
        event.preventDefault();
        event.stopPropagation();
        state.moved = false;
      }
    };
    row.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    row.addEventListener("pointercancel", onUp);
    row.addEventListener("click", onClick, true);
    const observer = new IntersectionObserver(([entry]) => (state.visible = entry?.isIntersecting ?? true));
    observer.observe(section);

    // Notes ke arrows khud bante hain jab section dikhta hai
    const strokes = [...section.querySelectorAll<SVGPathElement>("[data-draw]")];
    strokes.forEach((path) => {
      const length = path.getTotalLength();
      path.style.strokeDasharray = `${length}`;
      path.style.strokeDashoffset = reduce ? "0" : `${length}`;
    });
    const drawObserver = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        strokes.forEach((path, index) => {
          path.animate([{ strokeDashoffset: path.style.strokeDashoffset }, { strokeDashoffset: "0" }], {
            duration: reduce ? 1 : 900,
            delay: reduce ? 0 : 300 + index * 250,
            easing: "cubic-bezier(.65,0,.35,1)",
            fill: "forwards",
          });
        });
        drawObserver.disconnect();
      },
      { threshold: 0.35 },
    );
    drawObserver.observe(section);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      drawObserver.disconnect();
      row.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      row.removeEventListener("pointercancel", onUp);
      row.removeEventListener("click", onClick, true);
    };
  }, [n]);

  if (n === 0) return null;

  return (
    <section ref={sectionRef} aria-labelledby="new-title" className="relative overflow-hidden bg-[linear-gradient(180deg,#e2e6d7_0%,#d3d9c5_100%)] pt-24 pb-20 sm:pt-28">
      <div className="relative mx-auto flex max-w-[1240px] flex-col items-center px-5 text-center">
        <span className="inline-flex h-[37px] items-center rounded-full bg-paper/70 px-5 text-[0.95rem] font-medium text-pine">New this month on BooksBin</span>
        <h2 id="new-title" className="mt-6 max-w-[16ch] text-[clamp(2.4rem,5.6vw,5.2rem)] leading-[1.02] tracking-[-0.03em] text-night">
          Fresh off the press, straight to your shelf
        </h2>
        <p className="mt-5 max-w-[34rem] text-[clamp(1rem,1.4vw,1.25rem)] leading-relaxed text-olive">
          The latest additions to the catalogue, from new Hindi fiction to this year&apos;s talked-about thrillers. Drag the row to look around.
        </p>

        {/* Note: daayein */}
        <div aria-hidden className="pointer-events-none absolute top-[38%] right-[2%] hidden rotate-[14deg] lg:block">
          <p className="font-hand text-[30px] leading-[1.05] text-moss">
            just
            <br />
            arrived!
          </p>
          <svg viewBox="0 0 120 170" className="mt-1 ml-6 h-[170px] w-[120px] text-moss" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path data-draw d="M20 6 C 70 30, 104 80, 70 150" />
            <path data-draw d="M56 140 L 70 152 L 84 136" />
          </svg>
        </div>
        {/* Doodle: baayein */}
        <svg aria-hidden viewBox="0 0 60 40" className="pointer-events-none absolute top-[58%] left-[8%] hidden h-10 w-[60px] text-moss lg:block" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
          <path data-draw d="M10 34 L 26 6" />
          <path data-draw d="M30 34 L 46 6" />
        </svg>
      </div>

      {/* Curved cover row */}
      <div
        ref={rowRef}
        className="relative mt-10 h-[clamp(250px,34vw,500px)] cursor-grab touch-pan-y select-none [filter:drop-shadow(0_22px_18px_rgba(15,31,23,0.28))_drop-shadow(0_4px_6px_rgba(15,31,23,0.18))] active:cursor-grabbing"
        aria-label="New arrivals"
        role="list"
      >
        {books.map((book, index) => (
          <Link
            key={book.id}
            href={`/books/${book.id}`}
            role="listitem"
            draggable={false}
            ref={(el) => {
              cardRefs.current[index] = el;
            }}
            aria-label={`${book.title} by ${book.authorName}, ${formatINR(book.sellingPrice)}`}
            className="group absolute top-0 left-0 block bg-linen will-change-transform"
            style={{ visibility: "hidden" }}
          >
            {book.coverImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={book.coverImageUrl} alt="" draggable={false} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
            ) : (
              <span className="flex size-full items-end bg-pine p-3 font-serif text-paper">{book.title}</span>
            )}
            {/* Chhota frosted price tag, neeche-baayein */}
            <span className="absolute bottom-[8%] left-[9%] rounded-full bg-paper/75 px-2.5 py-1 text-[11px] font-semibold text-night backdrop-blur-md">
              {formatINR(book.sellingPrice)}
            </span>
          </Link>
        ))}
      </div>

      <div className="relative mt-10 flex justify-center">
        <span className="relative inline-flex rounded-full border-[1.5px] border-dashed border-moss/70 p-2">
          <Link href="/shop?sort=newest" className="inline-flex h-[54px] items-center rounded-full bg-pine px-8 font-semibold text-paper transition-colors hover:bg-pine-soft">
            See all new arrivals
          </Link>
        </span>
        <div aria-hidden className="pointer-events-none absolute top-1/2 left-[calc(50%-260px)] hidden -translate-y-1/2 -rotate-[14deg] sm:block">
          <p className="font-hand text-[26px] leading-none text-moss">free delivery above ₹499</p>
          <svg viewBox="0 0 90 40" className="mt-1 ml-24 h-10 w-[90px] text-moss" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path data-draw d="M4 8 C 30 34, 60 34, 84 22" />
            <path data-draw d="M74 16 L 85 22 L 76 32" />
          </svg>
        </div>
      </div>
    </section>
  );
}

/** Card ka mora hua chaukor (quad) — baayein kinara hL, daayein hR lamba, kone r se gol. */
function quad(w: number, H: number, hL: number, hR: number, r: number) {
  const tl = (H - hL) / 2;
  const bl = (H + hL) / 2;
  const tr = (H - hR) / 2;
  const br = (H + hR) / 2;
  const f = (value: number) => value.toFixed(1);
  return [
    `M ${f(0)} ${f(tl + r)}`,
    `Q ${f(0)} ${f(tl)} ${f(r)} ${f(tl + ((tr - tl) * r) / w)}`,
    `L ${f(w - r)} ${f(tr - ((tr - tl) * r) / w)}`,
    `Q ${f(w)} ${f(tr)} ${f(w)} ${f(tr + r)}`,
    `L ${f(w)} ${f(br - r)}`,
    `Q ${f(w)} ${f(br)} ${f(w - r)} ${f(br - ((br - bl) * r) / w)}`,
    `L ${f(r)} ${f(bl + ((br - bl) * r) / w)}`,
    `Q ${f(0)} ${f(bl)} ${f(0)} ${f(bl - r)}`,
    "Z",
  ].join(" ");
}
