"use client";

/**
 * Admin dashboard ka frame: left mein glass sidebar (Aurora reference), right mein kaam ki jagah.
 * Sidebar ke badge aur ring asli data se (pending orders, stock alerts, delivered share).
 */
import { BookOpen, LayoutDashboard, Library, LogOut, Menu, MessageSquareText, Package, Plus, Store, Ticket, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { useStore } from "@/components/providers/StoreProvider";
import {
  RailButton,
  SidebarHeader,
  SidebarItem,
  SidebarNav,
  SidebarPanel,
  SidebarPromo,
  SidebarRow,
  SidebarSection,
  SidebarUser,
} from "@/components/ui/GlassSidebar";
import { useApi } from "@/hooks/useApi";
import type { Dashboard } from "@/types/api";
import { cn } from "@/utils/cn";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, key: "Overview" },
  { href: "/admin/orders", label: "Orders", icon: Package, key: "Orders" },
  { href: "/admin/books", label: "Books and stock", icon: BookOpen, key: "Books" },
  { href: "/admin/categories", label: "Categories", icon: Library, key: "Categories" },
  { href: "/admin/customers", label: "Customers", icon: Users, key: "Customers" },
  { href: "/admin/coupons", label: "Coupons", icon: Ticket, key: "Coupons" },
  { href: "/admin/reviews", label: "Reviews", icon: MessageSquareText, key: "Reviews" },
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
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  return (
    <div className="flex min-h-dvh bg-[#e9ebe1]">
      <aside className="sticky top-0 hidden h-dvh w-[22rem] shrink-0 p-3 lg:block">
        <AdminSidebar />
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-night/60" aria-label="Close menu" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-3 left-3 w-[min(21.5rem,calc(100vw-1.5rem))]">
            <AdminSidebar onCollapse={() => setOpen(false)} />
          </aside>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-3 border-b border-rule bg-paper px-5 py-3 lg:hidden">
          <button type="button" onClick={() => setOpen(true)} className="grid size-9 place-items-center rounded-full hover:bg-pine/10" aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <span className="font-serif text-lg text-pine">Store dashboard</span>
        </div>
        <main id="main" className="mx-auto max-w-[1180px] px-5 py-8 sm:px-8 sm:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}

function AdminSidebar({ onCollapse }: { onCollapse?: () => void }) {
  const pathname = usePathname();
  const { user, signOut } = useStore();
  const { data } = useApi<Dashboard>("/admin/dashboard");

  const pending = data?.ordersByStatus.PENDING ?? 0;
  const stockAlerts = (data?.stock.lowStock ?? 0) + (data?.stock.outOfStock ?? 0);
  const delivered = data?.ordersByStatus.DELIVERED ?? 0;
  const cancelled = data?.ordersByStatus.CANCELLED ?? 0;
  const totalOrders = data?.totals.orders ?? 0;
  const deliveredShare = totalOrders - cancelled > 0 ? Math.round((delivered / (totalOrders - cancelled)) * 100) : 0;

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));
  const current = NAV.find((item) => isActive(item.href));
  const badges: Record<string, number | undefined> = { "/admin/orders": pending, "/admin/books": stockAlerts };

  return (
    <SidebarPanel
      label={current?.key ?? "Admin"}
      rail={
        <>
          <RailButton primary label="Add a book" href="/admin/books/new">
            <Plus className="size-5" aria-hidden />
          </RailButton>
          <RailButton label="View the store" href="/">
            <Store className="size-[1.1rem]" aria-hidden />
          </RailButton>
          <RailButton label="Orders" href="/admin/orders" badge={pending}>
            <Package className="size-[1.1rem]" aria-hidden />
          </RailButton>
          <RailButton label="Reviews" href="/admin/reviews">
            <MessageSquareText className="size-[1.1rem]" aria-hidden />
          </RailButton>
        </>
      }
    >
      <SidebarHeader icon={<BookOpen className="size-6 text-white" aria-hidden />} title="BooksBin" subtitle="Store dashboard" onCollapse={onCollapse} />
      <SidebarNav>
        {NAV.map(({ href, label, icon: Icon }) => (
          <SidebarItem key={href} href={href} active={isActive(href)} icon={<Icon className="size-[1.1rem]" aria-hidden />} badge={badges[href]}>
            {label}
          </SidebarItem>
        ))}
      </SidebarNav>

      <SidebarSection title="Shortcuts">
        <SidebarRow href="/admin/books/new" dot="#7fd1a1">
          Add a book
        </SidebarRow>
        <SidebarRow href="/admin/orders?status=PENDING" dot="#e3b55b" count={pending}>
          Orders to confirm
        </SidebarRow>
        <SidebarRow href="/admin/books" dot="#d98aa6" count={stockAlerts}>
          Stock alerts
        </SidebarRow>
        <SidebarRow href="/" dot="#86b3d9">
          View the store
        </SidebarRow>
      </SidebarSection>

      <SidebarPromo
        percent={deliveredShare}
        title="Fulfilment"
        subtitle={`${deliveredShare}% delivered`}
        cta={
          <Link href="/admin/orders" className="btn-fx shrink-0 rounded-full bg-mist px-3.5 py-2 text-[0.82rem] font-semibold text-night hover:bg-white">
            Orders
          </Link>
        }
      />

      <SidebarUser
        initial={user?.fullName.charAt(0).toUpperCase() ?? "A"}
        name={user?.fullName ?? "Admin"}
        detail={user?.email ?? ""}
        href="/admin"
        trailing={
          <button type="button" onClick={() => void signOut()} aria-label="Sign out" title="Sign out" className="gs-pill grid size-9 shrink-0 place-items-center rounded-full text-white transition-transform hover:scale-110">
            <LogOut className="size-4" aria-hidden />
          </button>
        }
      />
    </SidebarPanel>
  );
}

export function AdminTitle({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[2rem]">{title}</h1>
        {description && <p className="mt-1 text-sm text-sage">{description}</p>}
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
      <table className="w-full min-w-[640px] border-collapse text-left text-[0.88rem] [&_td]:border-t [&_td]:border-rule [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-[0.78rem] [&_th]:font-semibold [&_th]:text-sage [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-paper">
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
      className="h-10 w-full max-w-xs rounded-full border border-rule bg-white px-4 text-sm outline-none focus:border-pine"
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
      <span className="text-sage tabular-nums">
        {page} / {totalPages}
      </span>
      <button type="button" className="rounded-full border border-rule px-3 py-1 disabled:opacity-40" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </div>
  );
}
