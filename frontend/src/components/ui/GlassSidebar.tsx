"use client";

/**
 * Glass sidebar (Aurora reference ka BooksBin version) — storefront ke slide menu aur admin sidebar
 * dono isi se bante hain.
 *
 *  ┌ panel (gehra hara glass) ───────────┬ rail ┐
 *  │ header: logo + naam + collapse      │ safed│  <- rail par quick-action buttons
 *  │ search pill                         │ rail │
 *  │ [Home ====== safed, rail se juda ===]│      │
 *  │ [glass pill items ...]              │      │
 *  │ SECTION  (rang ke dots + counts)    │      │
 *  │ promo card · user card              │ HOME │  <- vertical page label
 *  └─────────────────────────────────────┴──────┘
 */
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export const RAIL_W = "4.4rem";

export function SidebarPanel({ children, rail, label, className }: { children: ReactNode; rail: ReactNode; label: string; className?: string }) {
  return (
    <div className={cn("gs-panel watermark-dark relative flex h-full flex-col overflow-hidden rounded-[2rem] text-white", className)}>
      <div className="relative z-10 flex min-h-0 flex-1 flex-col py-4 pr-[calc(4.4rem+0.5rem)] pl-4">{children}</div>
      <aside
        className="absolute top-2 right-2 bottom-2 z-10 flex flex-col items-center gap-2.5 rounded-[1.6rem] bg-white px-2 pt-4 pb-5 shadow-[0_0_0_1px_rgba(255,255,255,0.6),0_18px_30px_-18px_rgba(0,0,0,0.6)]"
        style={{ width: RAIL_W }}
      >
        {rail}
        <span className="mt-auto text-[0.68rem] font-semibold tracking-[0.32em] text-sage uppercase [writing-mode:vertical-rl] rotate-180" aria-hidden>
          {label}
        </span>
      </aside>
    </div>
  );
}

export function SidebarHeader({ icon, title, subtitle, onCollapse }: { icon: ReactNode; title: string; subtitle: string; onCollapse?: () => void }) {
  return (
    <div className="flex items-center gap-3 pr-3">
      <span className="grid size-14 shrink-0 place-items-center rounded-full border border-white/25 bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.35),rgba(255,255,255,0.06)_60%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_10px_20px_-10px_rgba(0,0,0,0.6)]">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-sans text-[1.15rem] leading-tight font-semibold text-white">{title}</p>
        <p className="truncate text-[0.78rem] text-white/60">{subtitle}</p>
      </div>
      {onCollapse && (
        <button type="button" onClick={onCollapse} aria-label="Close menu" className="gs-pill grid size-9 shrink-0 place-items-center rounded-full text-white transition-transform hover:scale-110">
          <ChevronLeft className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}

export function SidebarSearch({ onClick, hint = "/" }: { onClick: () => void; hint?: string }) {
  return (
    <button type="button" onClick={onClick} className="gs-pill btn-fx mt-4 mr-3 flex h-12 shrink-0 items-center gap-3 rounded-full px-4 text-left text-[0.95rem] text-white/55">
      <svg viewBox="0 0 20 20" className="size-[1.1rem] text-white" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
        <circle cx="9" cy="9" r="5.5" />
        <path d="M13.5 13.5 17 17" />
      </svg>
      <span className="flex-1">Search…</span>
      <kbd className="rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 text-[0.7rem] text-white/60">{hint}</kbd>
    </button>
  );
}

export function SidebarNav({ children }: { children: ReactNode }) {
  return <ul className="mt-4 flex shrink-0 flex-col gap-2.5">{children}</ul>;
}

interface ItemProps {
  icon: ReactNode;
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  active?: boolean;
  badge?: number | string;
  trailing?: ReactNode;
}

export function SidebarItem({ icon, children, href, onClick, active = false, badge, trailing }: ItemProps) {
  const className = cn(
    "btn-fx flex h-12 w-full items-center gap-3 px-4 text-[0.95rem] font-medium whitespace-nowrap",
    active ? "rounded-l-full rounded-r-none bg-white text-night" : "gs-pill rounded-full text-white/90 hover:text-white",
  );
  const body = (
    <>
      <span className={cn("grid size-5 place-items-center", active ? "text-night" : "text-white")}>{icon}</span>
      <span className="min-w-0 flex-1 truncate text-left">{children}</span>
      {badge !== undefined && badge !== 0 && (
        <span className="grid min-w-[1.4rem] place-items-center rounded-full bg-mist px-1.5 text-[0.72rem] leading-[1.4rem] font-bold text-night tabular-nums">{badge}</span>
      )}
      {trailing}
    </>
  );
  return (
    <li className={cn("gs-item relative transition-[margin] duration-300", active ? "gs-item--active mr-0" : "mr-3")}>
      {href ? (
        <Link href={href} onClick={onClick} aria-current={active ? "page" : undefined} className={className}>
          {body}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={className}>
          {body}
        </button>
      )}
    </li>
  );
}

export function SidebarSection({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("mt-5 flex min-h-0 flex-1 flex-col", className)}>
      <div className="mb-2 flex shrink-0 items-center justify-between pr-3 pl-1">
        <h2 className="font-sans text-[0.7rem] font-semibold tracking-[0.18em] text-white/50 uppercase !text-white/50">{title}</h2>
        {action}
      </div>
      <ul className="scrollbar-none -mr-1 min-h-0 flex-1 space-y-0.5 overflow-y-auto pr-4">{children}</ul>
    </section>
  );
}

export function SidebarRow({ href, onClick, dot, count, active, children }: { href: string; onClick?: () => void; dot: string; count?: number | string; active?: boolean; children: ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={cn("flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[0.92rem] transition-colors hover:bg-white/10", active ? "gs-pill text-white" : "text-white/80 hover:text-white")}
      >
        <span className="size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: dot }} aria-hidden />
        <span className="min-w-0 flex-1 truncate">{children}</span>
        {count !== undefined && <span className="rounded-full bg-white/10 px-2 py-0.5 text-[0.72rem] text-white/70 tabular-nums">{count}</span>}
      </Link>
    </li>
  );
}

/** Progress ring wala promo card (free delivery / low stock jaisa kuch). */
export function SidebarPromo({ percent, title, subtitle, cta }: { percent: number; title: string; subtitle: string; cta: ReactNode }) {
  const radius = 17;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="gs-pill mt-3 mr-3 flex shrink-0 items-center gap-2.5 rounded-3xl p-3">
      <svg viewBox="0 0 44 44" className="size-11 shrink-0 -rotate-90" aria-hidden>
        <circle cx="22" cy="22" r={radius} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="3.5" />
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          stroke="#e8d9a8"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - Math.min(100, Math.max(0, percent)) / 100)}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.95rem] font-semibold text-white">{title}</p>
        <p className="truncate text-[0.75rem] text-white/60">{subtitle}</p>
      </div>
      {cta}
    </div>
  );
}

export function SidebarUser({ initial, name, detail, href, online = true, trailing }: { initial: string; name: string; detail: string; href: string; online?: boolean; trailing?: ReactNode }) {
  return (
    <div className="mt-3 mr-3 flex shrink-0 items-center gap-3 border-t border-white/10 pt-3">
      <Link href={href} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl transition-colors hover:bg-white/5">
        <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#e8d9a8,#6b7f67)] font-sans text-sm font-bold text-night">
          {initial}
          {online && <span className="absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full border-2 border-[#13241a] bg-[#5be08f]" aria-hidden />}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[0.95rem] font-semibold text-white">{name}</span>
          <span className="block truncate text-[0.75rem] text-white/55">{detail}</span>
        </span>
      </Link>
      {trailing}
    </div>
  );
}

/** Rail ka button: primary (hara) ya halka. */
export function RailButton({ label, href, onClick, primary = false, badge, children }: { label: string; href?: string; onClick?: () => void; primary?: boolean; badge?: number; children: ReactNode }) {
  const className = cn(
    "relative grid size-11 place-items-center rounded-2xl transition-transform duration-200 hover:scale-110 active:scale-95",
    primary ? "bg-[linear-gradient(135deg,#35654f,#1e3a2e)] text-white shadow-[0_10px_18px_-8px_rgba(30,58,46,0.9)]" : "bg-[#eef0e6] text-night hover:bg-mist",
  );
  const body = (
    <>
      {children}
      {badge !== undefined && badge > 0 && (
        <span className="absolute -top-1 -right-1 grid min-w-[1.1rem] place-items-center rounded-full bg-night px-1 text-[0.62rem] leading-[1.1rem] font-bold text-white tabular-nums">{badge}</span>
      )}
    </>
  );
  return href ? (
    <Link href={href} onClick={onClick} aria-label={label} title={label} className={className}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={className}>
      {body}
    </button>
  );
}
