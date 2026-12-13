/**
 * Auth pages ka frame (Bloom "liquid glass" prompt ka BooksBin version).
 *
 * Do hisse: left mein shishe ka bada panel (logo, heading, form, ek kahavat) aur desktop par right mein
 * chhote shishe ke cards (reading community, order tracking, wishlist, free delivery).
 * Peeche ki kitaabon ki shelf layout.tsx mein hai.
 */
import { ArrowRight, Heart, Home, PackageCheck, Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

type Mode = "login" | "register" | "forgot" | "reset";

export function AuthShell({ title, description, mode, children }: { title: string; description: string; mode: Mode; children: ReactNode }) {
  const switchLink = mode === "register" ? { href: "/login", label: "Sign in" } : { href: "/register", label: "Create account" };

  return (
    <div className="relative flex min-h-dvh">
      {/* ───────── Left: form panel ───────── */}
      <section className="relative flex w-full flex-col lg:w-[52%]">
        <div aria-hidden className="liquid-glass-strong absolute inset-3 rounded-3xl bg-night/40 lg:inset-6" />
        <div className="relative z-10 flex min-h-dvh flex-col px-8 py-6 sm:px-12 lg:px-16 lg:py-9">
          <nav className="flex items-center justify-between">
            <Link href="/" aria-label="BooksBin home" className="transition-transform hover:scale-105">
              <Image src="/logo-light.svg" alt="BooksBin" width={1200} height={420} priority className="h-12 w-auto sm:h-14" />
            </Link>
            <Link href="/" className="liquid-glass btn-fx inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-white transition-transform hover:scale-105">
              <Home className="size-4" aria-hidden /> Back to store
            </Link>
          </nav>

          <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
            <h1 className="text-[clamp(2.2rem,4.2vw,3.6rem)] leading-[1.02] tracking-[-0.04em] !text-white">{title}</h1>
            <p className="mt-3 max-w-sm text-[0.98rem] text-white/70">{description}</p>

            <div className="mt-6 w-full max-w-[25rem] text-left">{children}</div>

            <ul className="mt-7 flex flex-wrap justify-center gap-2 [@media(max-height:800px)]:hidden">
              {["Free delivery above ₹499", "Cash on delivery", "Track every order"].map((pill) => (
                <li key={pill} className="liquid-glass rounded-full px-3.5 py-1.5 text-xs text-white/80">
                  {pill}
                </li>
              ))}
            </ul>
          </div>

          <figure className="text-center [@media(max-height:700px)]:hidden">
            <p className="text-xs tracking-[0.22em] text-white/50 uppercase">Read More · Grow More · Be More</p>
            <blockquote className="mt-3 text-[1.35rem] leading-snug tracking-[-0.02em] text-white">
              <span className="font-serif">A room without books</span> <span className="font-serif text-white/70 italic">is like a body without a soul.</span>
            </blockquote>
            <figcaption className="mt-3 flex items-center justify-center gap-3 text-xs tracking-[0.2em] text-white/55 uppercase">
              <span className="h-px w-8 bg-white/30" aria-hidden />
              Marcus Tullius Cicero
              <span className="h-px w-8 bg-white/30" aria-hidden />
            </figcaption>
          </figure>
        </div>
      </section>

      {/* ───────── Right: feature cards (desktop) ───────── */}
      <aside className="hidden w-[48%] flex-col p-6 lg:flex">
        <div className="flex items-center justify-end gap-3">
          <nav aria-label="Shop" className="liquid-glass flex items-center gap-1 rounded-full py-1.5 pr-1.5 pl-3">
            {[
              ["Shop", "/shop"],
              ["Bestsellers", "/shop?sort=popularity"],
              ["New", "/shop?sort=newest"],
            ].map(([label, href]) => (
              <Link key={href} href={href as string} className="rounded-full px-3 py-1.5 text-sm text-white/85 transition-colors hover:bg-white/15 hover:text-white">
                {label}
              </Link>
            ))}
            <span className="grid size-8 place-items-center rounded-full bg-white/10" aria-hidden>
              <ArrowRight className="size-4" />
            </span>
          </nav>
          <Link href={switchLink.href} className="liquid-glass btn-fx inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm text-white transition-transform hover:scale-105">
            {switchLink.label}
          </Link>
        </div>

        <div className="liquid-glass mt-6 w-60 rounded-3xl p-5">
          <h2 className="font-sans text-base font-semibold !text-white">Join our reading community</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-white/65">593 books, twelve shelves and one place to keep your wishlist, bag and orders.</p>
        </div>

        <div className="liquid-glass mt-auto rounded-[2.5rem] p-4">
          <div className="grid grid-cols-2 gap-4">
            <FeatureCard icon={<PackageCheck className="size-5" aria-hidden />} title="Order tracking">
              See every order move from packed to delivered.
            </FeatureCard>
            <FeatureCard icon={<Heart className="size-5" aria-hidden />} title="Wishlist">
              Save books now, buy them when you are ready.
            </FeatureCard>
          </div>
          <div className="liquid-glass mt-4 flex items-center gap-4 rounded-3xl p-3 pr-4">
            <div className="grid h-16 w-24 shrink-0 place-items-center rounded-2xl bg-white/10">
              <svg viewBox="0 0 80 52" className="h-11 w-auto" aria-hidden>
                <rect x="6" y="14" width="12" height="34" rx="1.5" fill="#c7cbb8" opacity="0.9" />
                <rect x="20" y="6" width="14" height="42" rx="1.5" fill="#6b7f67" />
                <rect x="36" y="16" width="11" height="32" rx="1.5" fill="#e3e6d8" opacity="0.85" />
                <rect x="50" y="10" width="13" height="38" rx="1.5" fill="#3e5a3f" transform="rotate(8 56 48)" />
                <rect x="2" y="48" width="76" height="2.5" rx="1" fill="#f0cf8f" opacity="0.7" />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-sans text-[0.98rem] font-semibold !text-white">Free delivery above ₹499</h3>
              <p className="mt-0.5 text-sm text-white/60">Cash on delivery across India, and cancel before dispatch.</p>
            </div>
            <Link href="/shop" aria-label="Browse the shop" className="liquid-glass grid size-10 shrink-0 place-items-center rounded-full text-white transition-transform hover:scale-110">
              <Plus className="size-5" aria-hidden />
            </Link>
          </div>
        </div>
      </aside>
    </div>
  );
}

function FeatureCard({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="liquid-glass rounded-3xl p-5 transition-transform hover:scale-[1.03]">
      <span className="grid size-8 place-items-center rounded-full bg-white/10">{icon}</span>
      <h3 className="mt-6 font-sans text-base font-semibold !text-white">{title}</h3>
      <p className="mt-1 text-sm text-white/60">{children}</p>
    </div>
  );
}
