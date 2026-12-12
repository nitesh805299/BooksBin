"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { useStore } from "@/components/providers/StoreProvider";
import { cn } from "@/utils/cn";

const LINKS = [
  { href: "/account/orders", label: "Orders" },
  { href: "/wishlist", label: "Wishlist" },
  { href: "/account", label: "Profile and addresses" },
];

export function AccountNav() {
  return (
    <Suspense fallback={<div className="h-40" />}>
      <Nav />
    </Suspense>
  );
}

function Nav() {
  const pathname = usePathname();
  const { user, signOut } = useStore();
  return (
    <nav aria-label="Account" className="lg:sticky lg:top-28 lg:self-start">
      <p className="font-serif text-2xl text-navy">{user?.fullName}</p>
      <p className="truncate text-sm text-slate">{user?.email}</p>
      <ul className="scrollbar-none mt-6 flex gap-1 overflow-x-auto lg:flex-col">
        {LINKS.map((link) => {
          const active = link.href === "/account" ? pathname === "/account" : pathname.startsWith(link.href);
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn("block rounded-lg px-3 py-2 text-[0.92rem] whitespace-nowrap transition-colors", active ? "bg-navy text-paper" : "text-ink hover:bg-linen")}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
        <li>
          <button type="button" onClick={() => void signOut()} className="block w-full rounded-lg px-3 py-2 text-left text-[0.92rem] whitespace-nowrap text-slate hover:bg-linen hover:text-navy">
            Sign out
          </button>
        </li>
      </ul>
    </nav>
  );
}
