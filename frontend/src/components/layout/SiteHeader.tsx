"use client";

/**
 * Premium header: upar ek patli hari patti (announcement), neeche tairta hua gehre hare rang ka
 * "pill" navbar — gradient kinara, shishe jaisi chamak, aur hover par ek capsule jo links ke beech
 * sarakta hai. Links: Home, Browse (dropdown), Bestsellers, New arrivals, Hindi.
 * Mobile par links ek gehre hare drawer mein khulte hain (BooksBin watermark ke saath).
 */
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, BookOpen, BookPlus, ChevronDown, Flame, Heart, Home, Languages, Library, Menu, PackageCheck, Search, ShoppingBag, User } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useStore } from "@/components/providers/StoreProvider";
import {
  RailButton,
  SidebarHeader,
  SidebarItem,
  SidebarNav,
  SidebarPanel,
  SidebarPromo,
  SidebarRow,
  SidebarSearch,
  SidebarSection,
  SidebarUser,
} from "@/components/ui/GlassSidebar";
import type { Category } from "@/types/api";
import { cn } from "@/utils/cn";
import { SearchOverlay } from "./SearchOverlay";

type NavKey = "home" | "browse" | "bestsellers" | "new" | "hindi";

// Shelf ke chhote rang ke dots (sidebar ki list mein).
const SHELF_DOTS = ["#e3b55b", "#7fd1a1", "#d98aa6", "#86b3d9", "#9db38f", "#c9876a", "#a99ad1", "#5fb3a8", "#d8c9a0", "#a3a85a", "#e08f78", "#c7cbb8"];

/** Rail par vertical likha jaane wala current page ka naam. */
function pageLabel(pathname: string): string {
  if (pathname === "/") return "Home";
  if (pathname.startsWith("/shop")) return "Shop";
  if (pathname.startsWith("/books")) return "Book";
  if (pathname.startsWith("/cart")) return "Bag";
  if (pathname.startsWith("/checkout")) return "Checkout";
  if (pathname.startsWith("/wishlist")) return "Wishlist";
  if (pathname.startsWith("/account")) return "Account";
  return "BooksBin";
}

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
      <div className="h-[2.05rem] bg-night" />
      <div className="sticky top-0 z-40 h-[4.75rem] px-3 pt-3">
        <div className="nav-pill mx-auto h-14 max-w-[1240px] rounded-full" />
      </div>
    </>
  );
}

function Header({ categories }: { categories: Category[] }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const router = useRouter();
  const { user, cart, setCartOpen, signOut, authLoading, wishlistIds } = useStore();
  const [browseOpen, setBrowseOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const browseRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Partial<Record<NavKey, HTMLElement | null>>>({});
  const [capsule, setCapsule] = useState<{ left: number; width: number; visible: boolean }>({ left: 0, width: 0, visible: false });
  const [hover, setHover] = useState<NavKey | null>(null);
  const count = cart?.itemCount ?? 0;

  const sort = search.get("sort");
  const category = search.get("category");
  const active: NavKey | null =
    pathname === "/"
      ? "home"
      : pathname === "/shop"
        ? category === "hindi-literature-novels"
          ? "hindi"
          : sort === "popularity"
            ? "bestsellers"
            : sort === "newest"
              ? "new"
              : "browse"
        : null;

  // Page badalte hi saare menus band. (Render ke dauraan pichhla path compare karna.)
  const routeKey = `${pathname}?${search.toString()}`;
  const [lastRoute, setLastRoute] = useState(routeKey);
  if (lastRoute !== routeKey) {
    setLastRoute(routeKey);
    setBrowseOpen(false);
    setMobileOpen(false);
    setAccountOpen(false);
  }

  // Capsule: hover wale link par, warna active link par.
  const placeCapsule = useCallback(() => {
    const target = hover ?? active;
    const el = target ? itemRefs.current[target] : null;
    const nav = navRef.current;
    if (!el || !nav) {
      setCapsule((previous) => ({ ...previous, visible: false }));
      return;
    }
    setCapsule({ left: el.offsetLeft, width: el.offsetWidth, visible: true });
  }, [active, hover]);

  useLayoutEffect(() => {
    placeCapsule();
  }, [placeCapsule]);

  useEffect(() => {
    window.addEventListener("resize", placeCapsule);
    const timer = setTimeout(placeCapsule, 400); // font load hone ke baad dobara naapo
    return () => {
      window.removeEventListener("resize", placeCapsule);
      clearTimeout(timer);
    };
  }, [placeCapsule]);

  // Bahar click ya Escape par dropdown band; "/" dabane par search.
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

  const linkClass = (key: NavKey) =>
    cn(
      "relative z-10 flex h-9 items-center gap-1.5 rounded-full px-4 text-[0.9rem] font-medium whitespace-nowrap transition-colors duration-200",
      active === key || hover === key ? "text-paper" : "text-paper/70",
    );

  return (
    <>
      <div className="bg-[linear-gradient(90deg,#0f1f17,#1e3a2e_50%,#0f1f17)] text-paper">
        <p className="mx-auto max-w-[1240px] px-5 py-2 text-center text-[0.8rem] tracking-[0.01em] text-paper/85">
          Free delivery on orders above ₹499. Cash on delivery available across India.
        </p>
      </div>

      <header className="sticky top-0 z-40 px-3 pt-3 pb-1">
        <div className="nav-pill mx-auto flex h-14 max-w-[1240px] items-center gap-2 rounded-full pr-2 pl-3 sm:pl-4">
          <button
            type="button"
            className="grid size-10 place-items-center rounded-full text-paper transition-colors hover:bg-white/10 lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>

          <Link href="/" className="flex shrink-0 items-center" aria-label="BooksBin home">
            <Image src="/logo-light.svg" alt="" width={1200} height={420} priority className="h-10 w-auto sm:h-11" />
          </Link>

          <nav aria-label="Main" className="ml-4 hidden lg:block" onMouseLeave={() => setHover(null)}>
            <div ref={navRef} className="relative flex items-center">
              <span
                aria-hidden
                className="absolute top-1/2 left-0 h-9 rounded-full border border-white/15 bg-[linear-gradient(180deg,rgba(255,255,255,0.2),rgba(255,255,255,0.06))] shadow-[0_6px_16px_-8px_rgba(0,0,0,0.6)] transition-[transform,width,opacity] duration-[420ms] ease-[var(--ease-vasari)]"
                style={{ width: capsule.width, transform: `translate(${capsule.left}px, -50%)`, opacity: capsule.visible ? 1 : 0 }}
              />
              <Link href="/" ref={(el) => {
                  itemRefs.current.home = el;
                }}
                onMouseEnter={() => setHover("home")}
                onFocus={() => setHover("home")} className={linkClass("home")}>
                <Home className="size-[0.95rem]" aria-hidden /> Home
              </Link>

              <div ref={browseRef} className="relative">
                <button
                  type="button"
                  ref={(el) => {
                  itemRefs.current.browse = el;
                }}
                onMouseEnter={() => setHover("browse")}
                onFocus={() => setHover("browse")}
                  onClick={() => setBrowseOpen((open) => !open)}
                  aria-expanded={browseOpen}
                  aria-controls="browse-menu"
                  className={linkClass("browse")}
                >
                  Browse
                  <ChevronDown className={cn("size-4 transition-transform duration-200", browseOpen && "rotate-180")} aria-hidden />
                </button>
                <AnimatePresence>
                  {browseOpen && (
                    <motion.div
                      id="browse-menu"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="gb-card absolute top-full left-0 z-20 mt-4 w-[34rem] p-3"
                    >
                      <ul className="grid grid-cols-2 gap-0.5">
                        {categories.map((item) => (
                          <li key={item.id}>
                            <Link href={`/shop?category=${item.slug}`} className="flex items-baseline justify-between gap-3 rounded-lg px-3 py-2 text-[0.9rem] text-ink transition-colors hover:bg-pine hover:text-paper">
                              <span>{item.name}</span>
                              <span className="text-[0.75rem] opacity-60 tabular-nums">{item.bookCount}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                      <Link href="/shop" className="mt-2 block rounded-lg border-t border-rule px-3 pt-3 pb-1 text-[0.88rem] font-semibold text-pine hover:underline">
                        See all books
                      </Link>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <Link href="/shop?sort=popularity" ref={(el) => {
                  itemRefs.current.bestsellers = el;
                }}
                onMouseEnter={() => setHover("bestsellers")}
                onFocus={() => setHover("bestsellers")} className={linkClass("bestsellers")}>
                Bestsellers
              </Link>
              <Link href="/shop?sort=newest" ref={(el) => {
                  itemRefs.current.new = el;
                }}
                onMouseEnter={() => setHover("new")}
                onFocus={() => setHover("new")} className={linkClass("new")}>
                New arrivals
              </Link>
              <Link href="/shop?category=hindi-literature-novels" ref={(el) => {
                  itemRefs.current.hindi = el;
                }}
                onMouseEnter={() => setHover("hindi")}
                onFocus={() => setHover("hindi")} className={linkClass("hindi")}>
                Hindi
              </Link>
            </div>
          </nav>

          <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-10 items-center gap-2 rounded-full text-paper transition-colors hover:bg-white/10 sm:border sm:border-white/15 sm:bg-white/[0.06] sm:pr-3 sm:pl-3.5 sm:hover:border-white/30 sm:hover:bg-white/10 max-sm:w-10 max-sm:justify-center"
              aria-label="Search books"
            >
              <Search className="size-[1.1rem]" />
              <span className="hidden w-36 text-left text-[0.88rem] text-paper/60 md:inline">Search title or author</span>
              <kbd className="hidden rounded border border-white/20 px-1.5 text-[0.7rem] text-paper/60 md:inline">/</kbd>
            </button>

            <div ref={accountRef} className="relative">
              {user ? (
                <button
                  type="button"
                  onClick={() => setAccountOpen((open) => !open)}
                  aria-expanded={accountOpen}
                  className="grid size-10 place-items-center rounded-full transition-colors hover:bg-white/10"
                  aria-label="Your account"
                >
                  <span className="grid size-8 place-items-center rounded-full bg-[linear-gradient(135deg,#c7cbb8,#6b7f67)] font-serif text-[1.02rem] text-night">{user.fullName.charAt(0).toUpperCase()}</span>
                </button>
              ) : (
                <Link
                  href="/login"
                  className={cn("btn-fx hidden h-10 items-center rounded-full bg-paper px-4 text-[0.88rem] font-semibold text-night hover:bg-mist sm:inline-flex", authLoading && "opacity-50")}
                >
                  Sign in
                </Link>
              )}
              {!user && (
                <Link href="/login" className="grid size-10 place-items-center rounded-full text-paper hover:bg-white/10 sm:hidden" aria-label="Sign in">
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
                    className="gb-card absolute top-full right-0 z-20 mt-4 w-60 p-2"
                  >
                    <p className="px-3 pt-2 pb-3 text-sm">
                      <span className="block font-semibold text-pine">{user.fullName}</span>
                      <span className="block truncate text-sage">{user.email}</span>
                    </p>
                    <div className="border-t border-rule pt-1.5">
                      {user.role === "ADMIN" && <MenuLink href="/admin">Store dashboard</MenuLink>}
                      <MenuLink href="/account/orders">Your orders</MenuLink>
                      <MenuLink href="/wishlist">Wishlist</MenuLink>
                      <MenuLink href="/account">Profile and addresses</MenuLink>
                      <button type="button" onClick={() => void signOut()} className="w-full rounded-lg px-3 py-2 text-left text-[0.9rem] text-ink transition-colors hover:bg-pine hover:text-paper">
                        Sign out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button type="button" onClick={() => setCartOpen(true)} className="relative grid size-10 place-items-center rounded-full text-paper transition-colors hover:bg-white/10" aria-label={`Open bag, ${count} ${count === 1 ? "item" : "items"}`}>
              <ShoppingBag className="size-[1.15rem]" />
              <AnimatePresence>
                {count > 0 && (
                  <motion.span
                    key={count}
                    initial={{ scale: 0.4 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 22 }}
                    className="absolute top-0.5 right-0.5 grid min-w-[1.1rem] place-items-center rounded-full bg-mist px-1 text-[0.65rem] leading-[1.1rem] font-bold text-night tabular-nums"
                  >
                    {count}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile slide menu: glass sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div className="fixed inset-0 z-[60] lg:hidden" initial="closed" animate="open" exit="closed">
            <motion.button
              type="button"
              aria-label="Close menu"
              className="absolute inset-0 bg-night/60"
              variants={{ open: { opacity: 1 }, closed: { opacity: 0 } }}
              onClick={() => setMobileOpen(false)}
            />
            <motion.nav
              aria-label="Mobile"
              variants={{ open: { x: 0 }, closed: { x: "-110%" } }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
              className="absolute inset-y-3 left-3 w-[min(21.5rem,calc(100vw-1.5rem))]"
            >
              <SidebarPanel
                label={pageLabel(pathname)}
                rail={
                  <>
                    <RailButton primary label="Open bag" badge={count} onClick={() => { setMobileOpen(false); setCartOpen(true); }}>
                      <ShoppingBag className="size-5" aria-hidden />
                    </RailButton>
                    <RailButton label="Search books" onClick={() => { setMobileOpen(false); setSearchOpen(true); }}>
                      <Search className="size-[1.1rem]" aria-hidden />
                    </RailButton>
                    <RailButton label="Wishlist" href="/wishlist" badge={wishlistIds.size}>
                      <Heart className="size-[1.1rem]" aria-hidden />
                    </RailButton>
                    <RailButton label={user ? "Your orders" : "Sign in"} href={user ? "/account/orders" : "/login"}>
                      <PackageCheck className="size-[1.1rem]" aria-hidden />
                    </RailButton>
                  </>
                }
              >
                <SidebarHeader icon={<BookOpen className="size-6 text-white" aria-hidden />} title="BooksBin" subtitle="Read More · Grow More" onCollapse={() => setMobileOpen(false)} />
                <SidebarSearch onClick={() => { setMobileOpen(false); setSearchOpen(true); }} />
                <SidebarNav>
                  <SidebarItem href="/" active={active === "home"} icon={<Home className="size-[1.1rem]" aria-hidden />}>
                    Home
                  </SidebarItem>
                  <SidebarItem href="/shop" active={active === "browse"} icon={<Library className="size-[1.1rem]" aria-hidden />}>
                    All books
                  </SidebarItem>
                  <SidebarItem href="/shop?sort=popularity" active={active === "bestsellers"} icon={<Flame className="size-[1.1rem]" aria-hidden />}>
                    Bestsellers
                  </SidebarItem>
                  <SidebarItem href="/shop?sort=newest" active={active === "new"} icon={<BookPlus className="size-[1.1rem]" aria-hidden />}>
                    New arrivals
                  </SidebarItem>
                  <SidebarItem href="/shop?category=hindi-literature-novels" active={active === "hindi"} icon={<Languages className="size-[1.1rem]" aria-hidden />}>
                    Hindi
                  </SidebarItem>
                </SidebarNav>

                <SidebarSection
                  title="Shelves"
                  action={
                    <Link href="/shop" aria-label="All shelves" className="gs-pill grid size-8 place-items-center rounded-full text-white transition-transform hover:scale-110">
                      <ArrowUpRight className="size-4" aria-hidden />
                    </Link>
                  }
                >
                  {categories.map((item, index) => (
                    <SidebarRow key={item.id} href={`/shop?category=${item.slug}`} dot={SHELF_DOTS[index % SHELF_DOTS.length] ?? "#c7cbb8"} count={item.bookCount} active={category === item.slug}>
                      {item.name}
                    </SidebarRow>
                  ))}
                </SidebarSection>

                <SidebarPromo
                  percent={Math.round((Number(cart?.subtotal ?? 0) / 499) * 100)}
                  title="Free delivery"
                  subtitle={Number(cart?.subtotal ?? 0) >= 499 ? "Unlocked on your bag" : `${Math.min(100, Math.round((Number(cart?.subtotal ?? 0) / 499) * 100))}% of ₹499`}
                  cta={
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        if (count > 0) setCartOpen(true);
                        else router.push("/shop");
                      }}
                      className="btn-fx shrink-0 rounded-full bg-mist px-3.5 py-2 text-[0.82rem] font-semibold text-night hover:bg-white"
                    >
                      {count > 0 ? "Bag" : "Shop"}
                    </button>
                  }
                />

                {user ? (
                  <SidebarUser initial={user.fullName.charAt(0).toUpperCase()} name={user.fullName} detail={user.email} href={user.role === "ADMIN" ? "/admin" : "/account"} />
                ) : (
                  <SidebarUser initial="G" name="Guest reader" detail="Sign in or create an account" href="/login" online={false} />
                )}
              </SidebarPanel>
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
    <Link href={href} className="block rounded-lg px-3 py-2 text-[0.9rem] text-ink transition-colors hover:bg-pine hover:text-paper">
      {children}
    </Link>
  );
}
