"use client";

/**
 * Hero ka 3D bookshelf.
 *
 * Har kitaab ek asli 3D dabba hai (CSS 3D transforms): saamne cover, baayein jild (spine),
 * daayein pannon ki moti side, upar pannon ka kinara. Koi 3D library nahi — sirf CSS
 * `transform-style: preserve-3d` aur Motion (springs), isliye page halka rehta hai.
 *
 * Motion:
 *  1. Page load par kitaabein ek-ek karke shelf par aakar tikti hain (ek hi baar).
 *  2. Mouse hilane par poori shelf halki si ghoomti hai (parallax) — mouse ka seedha jawab.
 *  3. Kitaab par hover / focus: woh shelf se thodi bahar aur saamne ghoom jaati hai.
 * "Reduce motion" setting par sirf static 3D pose dikhta hai.
 */
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import Link from "next/link";
import { useRef, type CSSProperties } from "react";
import type { BookSummary } from "@/types/api";

// Kapde ki jild jaise rang (CategorySpines ke saath mel khaate hain).
const SPINES = ["#14213d", "#7a3b32", "#3d5a4c", "#a8803f", "#2f4a6b"];

// Har kitaab ki jagah: shelf par aage-peeche (z), halka ghumaav (ry), aur height ka farq (scale).
const POSES = [
  { z: -30, ry: 14, scale: 0.9 },
  { z: 10, ry: 6, scale: 0.97 },
  { z: 46, ry: 0, scale: 1.05 },
  { z: 10, ry: -6, scale: 0.95 },
  { z: -30, ry: -14, scale: 0.88 },
];

type BookStyle = CSSProperties & Record<"--w" | "--h" | "--d", string>;

export function HeroBooks3D({ books }: { books: BookSummary[] }) {
  const reduce = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);

  // Mouse ki position (-0.5 se 0.5) -> spring ke through narm ghumaav.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const springX = useSpring(px, { stiffness: 90, damping: 18, mass: 0.6 });
  const springY = useSpring(py, { stiffness: 90, damping: 18, mass: 0.6 });
  const rotateY = useTransform(springX, [-0.5, 0.5], [-34, -8]);
  const rotateX = useTransform(springY, [-0.5, 0.5], [16, 4]);

  function onPointerMove(event: React.PointerEvent) {
    if (reduce || event.pointerType === "touch" || !stageRef.current) return;
    const box = stageRef.current.getBoundingClientRect();
    px.set((event.clientX - box.left) / box.width - 0.5);
    py.set((event.clientY - box.top) / box.height - 0.5);
  }

  function onPointerLeave() {
    px.set(0);
    py.set(0);
  }

  const shelf = books.slice(0, POSES.length);

  return (
    <div
      ref={stageRef}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="relative mx-auto w-full max-w-[44rem] select-none [perspective:1400px] [--bw:clamp(70px,19vw,150px)]"
    >
      {/* Peeche halki sunehri roshni — kitaabon ko "stage" deti hai */}
      <div aria-hidden className="absolute inset-x-[8%] top-[6%] bottom-[18%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(217,196,155,0.55),rgba(217,196,155,0)_72%)] blur-xl" />

      <motion.div
        className="relative pt-10 pb-4 [transform-style:preserve-3d]"
        style={reduce ? { rotateX: 10, rotateY: -21 } : { rotateX, rotateY }}
      >
        <ul className="relative flex items-end justify-center gap-[clamp(10px,2.4vw,22px)] [transform-style:preserve-3d]" aria-label="Bestselling books">
          {shelf.map((book, index) => {
            const pose = POSES[index] ?? { z: 0, ry: 0, scale: 1 };
            const spine = SPINES[index % SPINES.length] ?? "#14213d";
            return (
              <motion.li
                key={book.id}
                className={`[transform-style:preserve-3d] ${index === 0 || index === 4 ? "max-sm:hidden" : ""}`}
                initial={reduce ? false : { y: -90, opacity: 0, rotateZ: index % 2 ? 6 : -6 }}
                animate={{ y: 0, opacity: 1, rotateZ: 0 }}
                transition={{ delay: 0.25 + index * 0.11, type: "spring", stiffness: 210, damping: 17, mass: 0.9 }}
              >
                <Book3D book={book} spine={spine} pose={pose} />
              </motion.li>
            );
          })}
        </ul>

        {/* Shelf: ek 3D patta — upar ki satah + saamne ki moti patti */}
        <div aria-hidden className="relative mx-[-4%] h-[18px] [transform-style:preserve-3d]">
          <div className="absolute inset-x-0 top-0 h-[90px] origin-top bg-[linear-gradient(180deg,#22325a,#14213d)] [transform:rotateX(90deg)]" />
          <div className="absolute inset-0 rounded-b-[3px] bg-navy shadow-[0_26px_36px_-16px_rgba(20,33,61,0.6)]">
            <div className="absolute inset-x-0 top-0 h-px bg-white/20" />
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function Book3D({ book, spine, pose }: { book: BookSummary; spine: string; pose: { z: number; ry: number; scale: number } }) {
  const style: BookStyle = {
    "--w": `calc(var(--bw) * ${pose.scale})`,
    "--h": `calc(var(--bw) * ${pose.scale} * 1.5)`,
    "--d": `calc(var(--bw) * ${pose.scale} * 0.2)`,
    transform: `translateZ(${pose.z}px) rotateY(${pose.ry}deg)`,
  };

  return (
    <Link
      href={`/books/${book.id}`}
      aria-label={`${book.title} by ${book.authorName}`}
      className="group block outline-none [transform-style:preserve-3d]"
      style={style}
    >
      <motion.div
        className="relative h-[var(--h)] w-[var(--w)] [transform-style:preserve-3d]"
        // Hover / keyboard focus: kitaab shelf se bahar aakar seedhi saamne aati hai.
        whileHover={{ z: 40, rotateY: -pose.ry, y: -10 }}
        whileFocus={{ z: 40, rotateY: -pose.ry, y: -10 }}
        transition={{ type: "spring", stiffness: 260, damping: 20 }}
      >
        {/* Saamne: cover */}
        <div className="absolute inset-0 overflow-hidden rounded-r-[3px] bg-linen [backface-visibility:hidden] [transform:translateZ(calc(var(--d)/2))] group-focus-visible:outline-2 group-focus-visible:outline-offset-4 group-focus-visible:outline-navy">
          {book.coverImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={book.coverImageUrl} alt="" draggable={false} fetchPriority="high" className="size-full object-cover" />
          ) : (
            <div className="flex size-full items-end bg-navy p-3 font-serif text-sm text-paper">{book.title}</div>
          )}
          {/* Jild ke paas ka mod aur halki chamak */}
          <span className="absolute inset-y-0 left-0 w-[7%] bg-gradient-to-r from-black/35 via-white/15 to-transparent" />
          <span className="absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.18)_0%,rgba(255,255,255,0)_38%)]" />
        </div>

        {/* Peeche */}
        <div className="absolute inset-0 rounded-l-[3px] [transform:rotateY(180deg)_translateZ(calc(var(--d)/2))]" style={{ backgroundColor: spine }} />

        {/* Baayein: jild (spine) title ke saath */}
        <div
          className="absolute top-0 flex h-full w-[var(--d)] items-center justify-center overflow-hidden left-[calc((var(--w)-var(--d))/2)] [transform:rotateY(-90deg)_translateZ(calc(var(--w)/2))]"
          style={{ backgroundColor: spine }}
        >
          <span className="max-h-[88%] truncate font-serif text-[clamp(7px,1vw,10px)] text-paper/85 [writing-mode:vertical-rl]">{book.title}</span>
          <span className="absolute inset-0 bg-gradient-to-r from-black/25 via-white/10 to-black/30" />
        </div>

        {/* Daayein: pannon ki moti side (dhaariyon wali) */}
        <div className="absolute top-[1.5%] h-[97%] w-[var(--d)] left-[calc((var(--w)-var(--d))/2)] bg-[repeating-linear-gradient(90deg,#f7f1e3_0px,#f7f1e3_1px,#e4dac4_1px,#e4dac4_2px)] [transform:rotateY(90deg)_translateZ(calc(var(--w)/2-1px))]" />

        {/* Upar: pannon ka kinara */}
        <div className="absolute left-0 h-[var(--d)] w-[98%] top-[calc((var(--h)-var(--d))/2)] bg-[repeating-linear-gradient(0deg,#f7f1e3_0px,#f7f1e3_1px,#e4dac4_1px,#e4dac4_2px)] [transform:rotateX(90deg)_translateZ(calc(var(--h)/2-1px))]" />
      </motion.div>
    </Link>
  );
}
