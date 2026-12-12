import type { ReactNode } from "react";

/** Khaali jagah ke liye: kya hua aur aage kya karein. */
export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <svg viewBox="0 0 96 64" className="mb-6 w-24 text-navy/25" aria-hidden>
        <path d="M8 56h80" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <rect x="16" y="18" width="10" height="38" rx="1.5" fill="currentColor" opacity="0.5" />
        <rect x="28" y="10" width="12" height="46" rx="1.5" fill="currentColor" opacity="0.8" />
        <rect x="42" y="22" width="9" height="34" rx="1.5" fill="currentColor" opacity="0.4" />
        <rect x="56" y="14" width="11" height="42" rx="1.5" fill="currentColor" opacity="0.65" transform="rotate(12 61 56)" />
      </svg>
      <h2 className="text-2xl">{title}</h2>
      {children && <div className="mt-2 text-slate">{children}</div>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorNote({ title = "This page could not load.", children, action }: { title?: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div role="alert" className="mx-auto max-w-lg rounded-2xl border border-danger/20 bg-danger-soft/60 px-6 py-8 text-center">
      <h2 className="text-xl text-danger">{title}</h2>
      {children && <div className="mt-2 text-sm text-ink/80">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex justify-center py-16" role="status">
      <span className="size-6 animate-spin rounded-full border-2 border-navy/20 border-t-navy" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
