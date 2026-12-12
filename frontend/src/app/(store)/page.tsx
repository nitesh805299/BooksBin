/**
 * Home page. Saara data asli catalogue (PostgreSQL) se aata hai — kuch bhi hardcoded books nahi.
 */
import Link from "next/link";
import { Suspense } from "react";
import { BookCard, BookCardSkeleton, BookGrid } from "@/components/books/BookCard";
import { BookCover } from "@/components/books/BookCover";
import { CategorySpines } from "@/components/home/CategorySpines";
import { HeroBooks3D } from "@/components/home/HeroBooks3D";
import { SectionHeading } from "@/components/home/SectionHeading";
import { ButtonLink } from "@/components/ui/Button";
import { getCachedCategories, getCachedShelf } from "@/services/catalogue.cached";

export default async function HomePage() {
  const [categories, bestsellers] = await Promise.all([getCachedCategories(), getCachedShelf("popularity", 12)]);
  const totalBooks = categories.reduce((sum, category) => sum + (category.bookCount ?? 0), 0);

  return (
    <>
      {/* ── Hero ── */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-[1240px] items-center gap-6 px-5 pt-10 pb-12 sm:pt-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-8 lg:pt-16 lg:pb-20">
          <div className="relative z-10 max-w-xl">
            {/* Headline ki lines ek ke baad ek upar uthti hain (CSS, bina JS ke). */}
            <h1 className="text-[clamp(2.6rem,6vw,4.5rem)] leading-[1.02]">
              <span className="block animate-[hero-rise_0.8s_var(--ease-out-book)_both]">{totalBooks > 0 ? `${totalBooks} books,` : "Good books,"}</span>
              <span className="block animate-[hero-rise_0.8s_var(--ease-out-book)_0.08s_both]">chosen to be read.</span>
            </h1>
            <p className="mt-6 max-w-md animate-[hero-rise_0.8s_var(--ease-out-book)_0.16s_both] text-[1.08rem] leading-relaxed text-ink/80">
              Premchand and Murakami on the same shelf. Self-help that earns its place, thrillers that keep you up. Delivered anywhere in India.
            </p>
            <div className="mt-9 flex animate-[hero-rise_0.8s_var(--ease-out-book)_0.24s_both] flex-wrap gap-3">
              <ButtonLink href="/shop" size="lg">
                Browse the shop
              </ButtonLink>
              <ButtonLink href="/shop?sort=popularity" size="lg" variant="secondary">
                See bestsellers
              </ButtonLink>
            </div>
          </div>
          {bestsellers.length > 0 && <HeroBooks3D books={bestsellers} />}
        </div>
      </section>

      {/* ── Store promises ── */}
      <section aria-label="How we deliver" className="border-y border-rule bg-linen/50">
        <dl className="mx-auto grid max-w-[1240px] gap-6 px-5 py-8 sm:grid-cols-3 sm:gap-10">
          <StorePromise term="Free delivery above ₹499">Orders below that pay a flat ₹49, wherever you are in India.</StorePromise>
          <StorePromise term="Pay on delivery">Cash on delivery on every order, or pay online if you prefer.</StorePromise>
          <StorePromise term="Change of mind">Cancel any order yourself until it is confirmed for dispatch.</StorePromise>
        </dl>
      </section>

      {/* ── Shelves (categories) ── */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-[1240px] px-5 pt-20 sm:pt-24">
          <SectionHeading title="Pick a shelf" href="/shop" linkLabel="All books">
            Twelve shelves, from Hindi sahitya to science fiction.
          </SectionHeading>
          <CategorySpines categories={categories} />
        </section>
      )}

      {/* ── Bestsellers ── */}
      <section className="mx-auto max-w-[1240px] px-5 pt-20 sm:pt-24">
        <SectionHeading title="What readers are buying" href="/shop?sort=popularity" linkLabel="All bestsellers">
          The most ordered books in the shop right now.
        </SectionHeading>
        <BookGrid>
          {bestsellers.slice(0, 10).map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </BookGrid>
      </section>

      {/* ── Hindi feature ── */}
      <Suspense fallback={<div className="mt-24 h-[28rem] bg-navy" />}>
        <HindiFeature />
      </Suspense>

      {/* ── New arrivals ── */}
      <section className="mx-auto max-w-[1240px] px-5 pt-20 sm:pt-24">
        <SectionHeading title="New on the shelves" href="/shop?sort=newest" linkLabel="All new arrivals">
          Recently added to the catalogue.
        </SectionHeading>
        <Suspense fallback={<GridSkeleton />}>
          <NewArrivals />
        </Suspense>
      </section>

      {/* ── Offer ── */}
      <section className="mx-auto max-w-[1240px] px-5 pt-20 sm:pt-24">
        <div className="flex flex-col gap-6 rounded-[1.75rem] border border-gilt/30 bg-[radial-gradient(120%_140%_at_0%_0%,#f6efe0_0%,#efe5cf_100%)] px-7 py-9 sm:flex-row sm:items-center sm:justify-between sm:px-12">
          <div>
            <h2 className="text-[clamp(1.6rem,3vw,2.2rem)]">10% off your first order</h2>
            <p className="mt-2 max-w-md text-ink/75">
              Use code <span className="rounded-md bg-white/80 px-2 py-0.5 font-semibold tracking-wide text-navy">WELCOME10</span> at checkout on orders of ₹399 or more. Saves up to ₹150.
            </p>
          </div>
          <ButtonLink href="/shop" size="lg" className="self-start sm:self-auto">
            Start shopping
          </ButtonLink>
        </div>
      </section>
    </>
  );
}

function StorePromise({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="font-serif text-[1.15rem] text-navy">{term}</dt>
      <dd className="mt-1 text-[0.9rem] text-slate">{children}</dd>
    </div>
  );
}

async function HindiFeature() {
  const books = await getCachedShelf("popularity", 6, "hindi-literature-novels");
  if (books.length === 0) return null;
  const [lead, ...rest] = books;
  if (!lead) return null;

  return (
    <section className="mt-24 bg-navy text-paper">
      <div className="mx-auto grid max-w-[1240px] gap-12 px-5 py-20 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
        <div>
          <p lang="hi" className="font-serif text-[1.4rem] text-gilt-soft">
            हिंदी साहित्य
          </p>
          <h2 className="mt-3 text-[clamp(2rem,4vw,3rem)] text-paper">From Godaan to October Junction</h2>
          <p className="mt-5 max-w-md leading-relaxed text-paper/70">
            A shelf for Hindi fiction and poetry: Premchand, Renu, Mannu Bhandari, Dinkar, and the newer voices writing in the language today.
          </p>
          <Link
            href="/shop?category=hindi-literature-novels"
            className="mt-8 inline-flex h-12 items-center rounded-full bg-paper px-6 font-semibold text-navy transition-colors hover:bg-linen"
          >
            Browse Hindi books
          </Link>
        </div>
        <ul className="grid grid-cols-3 gap-4 sm:gap-6">
          {[lead, ...rest].slice(0, 6).map((book) => (
            <li key={book.id}>
              <Link href={`/books/${book.id}`} className="group block">
                <div className="shadow-[0_16px_28px_-16px_rgba(0,0,0,0.7)] transition-transform duration-300 ease-[var(--ease-out-book)] group-hover:-translate-y-1.5">
                  <BookCover title={book.title} authorName={book.authorName} src={book.coverImageUrl} sizes="sm" />
                </div>
                <p className="mt-2.5 line-clamp-1 font-serif text-[0.95rem] text-paper">{book.title}</p>
                <p className="line-clamp-1 text-[0.78rem] text-paper/55">{book.authorName}</p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

async function NewArrivals() {
  const books = await getCachedShelf("newest", 10);
  return (
    <BookGrid>
      {books.map((book) => (
        <BookCard key={book.id} book={book} />
      ))}
    </BookGrid>
  );
}

function GridSkeleton() {
  return (
    <BookGrid>
      {Array.from({ length: 5 }, (_, index) => (
        <BookCardSkeleton key={index} />
      ))}
    </BookGrid>
  );
}
