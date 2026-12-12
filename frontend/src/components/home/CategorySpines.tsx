/**
 * Categories ko book spines (jild) ki tarah dikhata hai. Hover / focus par spine
 * thodi bahar khinchti hai — jaise shelf se kitaab nikaalte hain.
 * Mobile par yeh shelf horizontally scroll hoti hai.
 */
import Link from "next/link";
import type { Category } from "@/types/api";

// Kapde ki jild jaise dabe hue rang — saare palette ke saath mel khaate hain.
const CLOTH = ["#14213d", "#3d5a4c", "#7a3b32", "#a8803f", "#2f4a6b", "#5b4466", "#24343f", "#8a5a36", "#4c5f3a", "#6b2f3f", "#33506b", "#5e5440"];
const HEIGHTS = [92, 100, 86, 96, 90, 100, 84, 94, 88, 98, 91, 87];

export function CategorySpines({ categories }: { categories: Category[] }) {
  return (
    <div className="scrollbar-none -mx-5 overflow-x-auto px-5 pb-2">
      <ul className="flex min-w-max items-end gap-2.5 border-b-[10px] border-navy pt-6 sm:gap-3 lg:min-w-0" aria-label="Book categories">
        {categories.map((category, index) => {
          const cloth = CLOTH[index % CLOTH.length];
          const height = HEIGHTS[index % HEIGHTS.length] ?? 90;
          const light = cloth === "#a8803f";
          return (
            <li key={category.id} className="w-[4.1rem] shrink-0 sm:w-[4.6rem] lg:flex-1" style={{ height: `${(height / 100) * 20}rem` }}>
              <Link
                href={`/shop?category=${category.slug}`}
                className="group relative flex h-full flex-col items-center justify-between rounded-t-[4px] px-2 pt-4 pb-3 transition-transform duration-300 ease-[var(--ease-out-book)] hover:-translate-y-3 focus-visible:-translate-y-3"
                style={{ backgroundColor: cloth, color: light ? "#14213d" : "#fbf8f1" }}
              >
                {/* Spine ke upar-neeche ki sunehri dhaariyan */}
                <span aria-hidden className="absolute inset-x-2 top-2 h-px opacity-50" style={{ backgroundColor: light ? "#14213d" : "#d9c49b" }} />
                <span aria-hidden className="absolute inset-x-2 top-3 h-px opacity-30" style={{ backgroundColor: light ? "#14213d" : "#d9c49b" }} />
                <span className="font-serif text-[0.98rem] leading-tight [writing-mode:vertical-rl] rotate-180 sm:text-[1.05rem]">{category.name}</span>
                <span className="text-[0.7rem] opacity-70 tabular-nums">{category.bookCount}</span>
                <span aria-hidden className="pointer-events-none absolute inset-0 rounded-t-[4px] bg-gradient-to-r from-black/20 via-transparent to-white/10" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
