"use client";

/**
 * Admin dashboard ka frame: left mein navy sidebar, right mein kaam ki jagah.
 * Storefront se alag, zyada "workspace" jaisa look — dense tables, kam decoration.
 */
import { BookOpen, LayoutDashboard, Library, LogOut, Menu, MessageSquareText, Package, Store, Ticket, Users, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { useStore } from "@/components/providers/StoreProvider";
import { cn } from "@/utils/cn";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: Package },
  { href: "/admin/books", label: "Books and stock", icon: BookOpen },
  { href: "/admin/categories", label: "Categories", icon: Library },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/coupons", label: "Coupons", icon: Ticket },
  { href: "/admin/reviews", label: "Reviews", icon: MessageSquareText },
];

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <RequireAuth admin>
      <Suspense>
        <Shell>{children}</Shell>
      </Suspense>
    </RequireAuth>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, signOut } = useStore();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  const nav = (
    <nav aria-label="Admin" className="flex h-full flex-col">
      <Link href="/admin" className="mb-8 inline-flex w-fit rounded-lg bg-paper px-2.5 py-1.5">
        <Image src="/logo.svg" alt="BooksBin" width={1200} height={420} className="h-9 w-auto" />
      </Link>
      <ul className="space-y-0.5">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-[0.9rem] transition-colors", active ? "bg-white/12 text-paper" : "text-paper/65 hover:bg-white/6 hover:text-paper")}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-auto space-y-0.5 border-t border-white/10 pt-4">
        <Link href="/" className="flex items-center gap-3 rounded-lg px-3 py-2 text-[0.88rem] text-paper/65 hover:bg-white/6 hover:text-paper">
          <Store className="size-4" aria-hidden /> View the store
        </Link>
        <button type="button" onClick={() => void signOut()} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[0.88rem] text-paper/65 hover:bg-white/6 hover:text-paper">
          <LogOut className="size-4" aria-hidden /> Sign out
        </button>
        <p className="px-3 pt-2 text-[0.75rem] text-paper/40">{user?.email}</p>
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-dvh bg-[#f6f3ec]">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 bg-navy px-4 py-6 lg:block">{nav}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-navy/40" aria-label="Close menu" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-navy px-4 py-6">
            <button type="button" onClick={() => setOpen(false)} className="absolute top-4 right-4 grid size-9 place-items-center rounded-full text-paper hover:bg-white/10" aria-label="Close menu">
              <X className="size-4" />
            </button>
            {nav}
          </aside>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-3 border-b border-rule bg-paper px-5 py-3 lg:hidden">
          <button type="button" onClick={() => setOpen(true)} className="grid size-9 place-items-center rounded-full hover:bg-navy/5" aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <span className="font-serif text-lg text-navy">Store dashboard</span>
        </div>
        <main id="main" className="mx-auto max-w-[1180px] px-5 py-8 sm:px-8 sm:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}

export function AdminTitle({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[2rem]">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("rounded-2xl border border-rule bg-white", className)}>{children}</section>;
}

/** Saari admin tables ka ek jaisa look. */
export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-[0.88rem] [&_td]:border-t [&_td]:border-rule [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-[0.78rem] [&_th]:font-semibold [&_th]:text-slate [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-paper">
        {children}
      </table>
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <input
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className="h-10 w-full max-w-xs rounded-full border border-rule bg-white px-4 text-sm outline-none focus:border-navy"
    />
  );
}

export function Pager({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (page: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-end gap-3 border-t border-rule px-4 py-3 text-sm">
      <button type="button" className="rounded-full border border-rule px-3 py-1 disabled:opacity-40" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <span className="text-slate tabular-nums">
        {page} / {totalPages}
      </span>
      <button type="button" className="rounded-full border border-rule px-3 py-1 disabled:opacity-40" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </div>
  );
}
