import Image from "next/image";
import Link from "next/link";
import type { Category } from "@/types/api";

export function SiteFooter({ categories }: { categories: Category[] }) {
  return (
    <footer className="mt-24 bg-navy text-paper/80">
      <div className="mx-auto grid max-w-[1240px] gap-12 px-5 pt-16 pb-10 md:grid-cols-[1.3fr_1fr_1fr_1fr]">
        <div>
          <div className="inline-block rounded-xl bg-paper px-3 py-2">
            <Image src="/logo.svg" alt="BooksBin" width={1200} height={420} className="h-12 w-auto" />
          </div>
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-paper/70">
            An independent online bookshop, shipping across India. Every title on these shelves was picked by one person who reads them.
          </p>
        </div>

        <FooterColumn title="Shelves">
          {categories.slice(0, 6).map((category) => (
            <FooterLink key={category.id} href={`/shop?category=${category.slug}`}>
              {category.name}
            </FooterLink>
          ))}
        </FooterColumn>

        <FooterColumn title="More shelves">
          {categories.slice(6).map((category) => (
            <FooterLink key={category.id} href={`/shop?category=${category.slug}`}>
              {category.name}
            </FooterLink>
          ))}
        </FooterColumn>

        <FooterColumn title="Your account">
          <FooterLink href="/account/orders">Track an order</FooterLink>
          <FooterLink href="/wishlist">Wishlist</FooterLink>
          <FooterLink href="/account">Addresses</FooterLink>
          <FooterLink href="/login">Sign in</FooterLink>
        </FooterColumn>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-2 px-5 py-6 text-[0.78rem] text-paper/50 sm:flex-row sm:justify-between">
          <p>© BooksBin. Prices in Indian rupees, inclusive of taxes.</p>
          <p>Book details and covers from Open Library. This is a demo store; prices and stock are illustrative.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="font-sans text-sm font-semibold text-paper">{title}</h2>
      <ul className="mt-4 space-y-2.5 text-sm">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="transition-colors hover:text-paper">
        {children}
      </Link>
    </li>
  );
}
