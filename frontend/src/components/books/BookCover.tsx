/**
 * Book cover. Har cover ek fixed 2:3 frame mein rehta hai, isliye image load hone par
 * page "jump" nahi karta (no layout shift). Cover na ho ya load na ho to typographic fallback.
 *
 * `<img>` jaan-boojh kar use kiya hai: covers Open Library ke server se aate hain aur
 * free hosting par Next.js image optimisation ki limit jaldi khatam ho jaati hai.
 */
"use client";

import { useState } from "react";
import { cn } from "@/utils/cn";

const FALLBACK_TINTS = ["#1e3a2e", "#3e5a3f", "#3d4337", "#0f1f17", "#4a5a46", "#2a4a3b"];

interface BookCoverProps {
  title: string;
  authorName?: string | null | undefined;
  src: string | null | undefined;
  className?: string;
  sizes?: "sm" | "md" | "lg";
  priority?: boolean;
}

export function BookCover({ title, authorName, src, className, sizes = "md", priority = false }: BookCoverProps) {
  const [failed, setFailed] = useState(false);
  const tint = FALLBACK_TINTS[(title.charCodeAt(0) + title.length) % FALLBACK_TINTS.length];
  // Open Library: -S / -M / -L sizes. Chhoti jagah par chhoti image (kam data).
  const url = src && sizes !== "lg" ? src.replace(/-L\.jpg$/, sizes === "sm" ? "-M.jpg" : "-L.jpg") : src;

  return (
    <div className={cn("relative aspect-[2/3] overflow-hidden rounded-[3px] bg-linen", className)}>
      {url && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={`Cover of ${title}`}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover contrast-[1.04] saturate-[1.06]"
        />
      ) : (
        <div className="absolute inset-0 flex flex-col justify-between p-[9%] text-paper" style={{ backgroundColor: tint }} aria-label={`Cover of ${title}`} role="img">
          <span className="font-serif text-[clamp(0.8rem,1.6vw,1.15rem)] leading-tight">{title}</span>
          {authorName && <span className="text-[0.7rem] opacity-70">{authorName}</span>}
        </div>
      )}
      {/* Kitaab ki jild (spine) ka halka shadow — cover ko flat image se kitaab jaisa banata hai. */}
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-[6%] bg-gradient-to-r from-black/25 via-white/10 to-transparent" />
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[3px] ring-1 ring-black/10 ring-inset" />
      {/* Halki diagonal chamak — chhapi hui jild jaisi */}
      <span aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.16)_0%,rgba(255,255,255,0)_34%,rgba(0,0,0,0)_70%,rgba(0,0,0,0.08)_100%)]" />
    </div>
  );
}
