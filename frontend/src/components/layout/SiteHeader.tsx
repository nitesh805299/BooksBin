"use client";

/**
 * Site header: announcement line, logo, navigation (Browse dropdown), search, account aur bag.
 * Mobile par navigation ek slide-in panel ban jaata hai.
 */
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useStore } from "@/components/providers/StoreProvider";
import type { Category } from "@/types/api";
import { cn } from "@/utils/cn";
import { SearchOverlay } from "./SearchOverlay";

export function SiteHeader({ categories }: { categories: Category[] }) {
  return (
    <Suspense fallback={<HeaderFallback />}>
      <Header categories={categories} />
    </Suspense>
  );
}

/** Jab tak header ka interactive hissa load ho, same height ki saadi patti (layout jump nahi hota). */
function HeaderFallback() {
  return (
    <>
      <div className="h-[2.05rem] bg-navy" />
      <div className="sticky top-0 z-40 h-16 border-b border-rule bg-paper sm:h-[4.5rem]">
        <div className="mx-auto flex h-full max-w-[1240px] items-center px-5">
          <Image src="/logo.svg" alt="BooksBin" width={1200} height={420} priority className="h-11 w-auto sm:h-12" />
        </div>
      </div>
    </>
  );
}

function Header({ categories }: { categories: Category[] }) {
  const pathname = usePathname();
  const { user, cart, setCartOpen, signOut, authLoading } = useStore();
  const [browseOpen, setBrowseOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const browseRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const count = cart?.itemCount ?? 0;

  // Page badalte hi saare menus band. (Render ke dauraan pichhla path compare karna —
  // React ka suggested tareeka, effect se extra render nahi hota.)
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setBrowseOpen(false);
    setMobileOpen(false);
    setAccountOpen(false);
  }

  // Bahar click ya Escape par dropdown band.
  useEffect(() => {
    function onPointer(event: PointerEvent) {
      const target = event.target as Node;
      if (!browseRef.current?.contains(target)) setBrowseOpen(false);
      if (!accountRef.current?.contains(target)) setAccountOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setBrowseOpen(false);
        setAccountOpen(false);
      }
      // "/" dabane par search khulta hai (jab kisi input mein type nahi ho raha).
      if (event.key === "/" && !(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)) {
        event.preventDefault();
        setSearchOpen(true);
      }
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const navLink = (href: string, label: string) => (
    <Link
      href={href}
      className={cn(
        "relative py-2 text-[0.92rem] font-medium text-navy/80 transition-colors hover:text-navy",
        pathname === href && "text-navy after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:bg-gilt",
      )}
    >
      {label}
    </Link>
  );

  return (
    <>
      <div className="bg-navy text-paper">
        <p className="mx-auto max-w-[1240px] px-5 py-2 text-center text-[0.8rem] tracking-[0.01em] text-paper/85">
          Free delivery on orders above ₹499. Cash on delivery available across India.
        </p>
      </div>

      <header className="sticky top-0 z-40 border-b border-rule bg-paper/90 backdrop-blur-md supports-[backdrop-filter]:bg-paper/80">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-4 px-5 sm:h-[4.5rem]">
          <button type="button" className="-ml-2 grid size-10 place-items-center rounded-full text-navy hover:bg-navy/5 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>

          <Link href="/" className="flex shrink-0 items-center" aria-label="BooksBin home">
            <Image src="/logo.svg" alt="" width={1200} height={420} priority className="h-11 w-auto sm:h-12" />
          </Link>

          <nav aria-label="Main" className="ml-8 hidden items-center gap-7 lg:flex">
            <div ref={browseRef} className="relative">
              <button
                type="button"
                onClick={() => setBrowseOpen((open) => !open)}
                aria-expanded={browseOpen}
                aria-controls="browse-menu"
                className="flex items-center gap-1 py-2 text-[0.92rem] font-medium text-navy/80 transition-colors hover:text-navy"
              >
                Browse
                <ChevronDown className={cn("size-4 transition-transform duration-200", browseOpen && "rotate-180")} />
              </button>
              <AnimatePresence>
                {browseOpen && (
                  <motion.div
                    id="browse-menu"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute top-full left-0 mt-3 w-[34rem] rounded-2xl border border-rule bg-paper p-3 shadow-[0_24px_48px_-24px_rgba(20,33,61,0.35)]"
                  >
                    <ul className="grid grid-cols-2 gap-0.5">
                      {categories.map((category) => (
                        <li key={category.id}>
                          <Link href={`/shop?category=${category.slug}`} className="flex items-baseline justify-between gap-3 rounded-lg px-3 py-2 text-[0.9rem] text-ink transition-colors hover:bg-linen">
                            <span>{category.name}</span>
                            <span className="text-[0.75rem] text-slate tabular-nums">{category.bookCount}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <Link href="/shop" className="mt-2 block rounded-lg border-t border-rule px-3 pt-3 pb-1 text-[0.88rem] font-semibold text-navy hover:underline">
                      See all books
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            {navLink("/shop?sort=popularity", "Bestsellers")}
            {navLink("/shop?sort=newest", "New arrivals")}
            {navLink("/shop?category=hindi-literature-novels", "Hindi")}
          </nav>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-10 items-center gap-2 rounded-full text-navy transition-colors hover:bg-navy/5 sm:border sm:border-rule sm:bg-white/60 sm:pr-3 sm:pl-3.5 sm:hover:border-navy/30 max-sm:w-10 max-sm:justify-center"
              aria-label="Search books"
            >
              <Search className="size-[1.1rem]" />
              <span className="hidden w-40 text-left text-[0.88rem] text-slate md:inline">Search title or author</span>
              <kbd className="hidden rounded border border-rule px-1.5 text-[0.7rem] text-slate md:inline">/</kbd>
            </button>

            <div ref={accountRef} className="relative">
              {user ? (
                <button
                  type="button"
                  onClick={() => setAccountOpen((open) => !open)}
                  aria-expanded={accountOpen}
                  className="grid size-10 place-items-center rounded-full font-serif text-[1.05rem] text-navy transition-colors hover:bg-navy/5"
                  aria-label="Your account"
                >
                  <span className="grid size-8 place-items-center rounded-full bg-linen-deep">{user.fullName.charAt(0).toUpperCase()}</span>
                </button>
              ) : (
                <Link href="/login" className={cn("grid size-10 place-items-center rounded-full text-navy transition-colors hover:bg-navy/5", authLoading && "opacity-50")} aria-label="Sign in">
                  <User className="size-[1.15rem]" />
                </Link>
              )}
              <AnimatePresence>
                {accountOpen && user && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
                    transition={{ duration: 0.18 }}
                    className="absolute top-full right-0 mt-2 w-60 rounded-2xl border border-rule bg-paper p-2 shadow-[0_24px_48px_-24px_rgba(20,33,61,0.35)]"
                  >
                    <p className="px-3 pt-2 pb-3 text-sm">
                      <span className="block font-semibold text-navy">{user.fullName}</span>
                      <span className="block truncate text-slate">{user.email}</span>
                    </p>
                    <div className="border-t border-rule pt-1.5">
                      {user.role === "ADMIN" && <MenuLink href="/admin">Store dashboard</MenuLink>}
                      <MenuLink href="/account/orders">Your orders</MenuLink>
                      <MenuLink href="/wishlist">Wishlist</MenuLink>
                      <MenuLink href="/account">Profile and addresses</MenuLink>
                      <button type="button" onClick={() => void signOut()} className="w-full rounded-lg px-3 py-2 text-left text-[0.9rem] text-ink hover:bg-linen">
                        Sign out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button type="button" onClick={() => setCartOpen(true)} className="relative grid size-10 place-items-center rounded-full text-navy transition-colors hover:bg-navy/5" aria-label={`Open bag, ${count} ${count === 1 ? "item" : "items"}`}>
              <ShoppingBag className="size-[1.15rem]" />
              <AnimatePresence>
                {count > 0 && (
                  <motion.span
                    key={count}
                    initial={{ scale: 0.4 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 22 }}
                    className="absolute top-0.5 right-0.5 grid min-w-[1.1rem] place-items-center rounded-full bg-gilt px-1 text-[0.65rem] leading-[1.1rem] font-bold text-white tabular-nums"
                  >
                    {count}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile navigation */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div className="fixed inset-0 z-[60] lg:hidden" initial="closed" animate="open" exit="closed">
            <motion.button
              type="button"
              aria-label="Close menu"
              className="absolute inset-0 bg-navy/40"
              variants={{ open: { opacity: 1 }, closed: { opacity: 0 } }}
              onClick={() => setMobileOpen(false)}
            />
            <motion.nav
              aria-label="Mobile"
              variants={{ open: { x: 0 }, closed: { x: "-100%" } }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
              className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-paper"
            >
              <div className="flex items-center justify-between border-b border-rule px-5 py-3">
                <Image src="/logo.svg" alt="BooksBin" width={1200} height={420} className="h-10 w-auto" />
                <button type="button" onClick={() => setMobileOpen(false)} className="grid size-10 place-items-center rounded-full hover:bg-navy/5" aria-label="Close menu">
                  <X className="size-5" />
                </button>
              </div>
              <div className="flex flex-col px-3 py-4">
                <MobileLink href="/shop?sort=popularity">Bestsellers</MobileLink>
                <MobileLink href="/shop?sort=newest">New arrivals</MobileLink>
                <MobileLink href="/shop">All books</MobileLink>
                <p className="mt-5 mb-1 px-3 text-[0.8rem] font-medium text-slate">Shelves</p>
                {categories.map((category) => (
                  <MobileLink key={category.id} href={`/shop?category=${category.slug}`} small>
                    {category.name}
                  </MobileLink>
                ))}
                <div className="mt-5 border-t border-rule pt-4">
                  {user ? (
                    <>
                      {user.role === "ADMIN" && <MobileLink href="/admin">Store dashboard</MobileLink>}
                      <MobileLink href="/account/orders">Your orders</MobileLink>
                      <MobileLink href="/wishlist">Wishlist</MobileLink>
                      <MobileLink href="/account">Profile and addresses</MobileLink>
                    </>
                  ) : (
                    <MobileLink href="/login">Sign in or create an account</MobileLink>
                  )}
                </div>
              </div>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}

function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="block rounded-lg px-3 py-2 text-[0.9rem] text-ink hover:bg-linen">
      {children}
    </Link>
  );
}

function MobileLink({ href, children, small = false }: { href: string; children: React.ReactNode; small?: boolean }) {
  return (
    <Link href={href} className={cn("rounded-lg px-3 py-2.5 text-navy hover:bg-linen", small ? "text-[0.92rem]" : "font-serif text-xl")}>
      {children}
    </Link>
  );
}
