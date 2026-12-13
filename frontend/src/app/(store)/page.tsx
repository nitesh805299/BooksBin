/**
 * Home page. Saara data asli catalogue (PostgreSQL) se aata hai — kuch bhi hardcoded books nahi.
 */
import { Suspense } from "react";
import { BookCard, BookGrid } from "@/components/books/BookCard";
import { HindiSpatial } from "@/components/home/HindiSpatial";
import { NewArrivalsReel } from "@/components/home/NewArrivalsReel";
import { ShelfPicker } from "@/components/home/ShelfPicker";
import { HeroShelf3D } from "@/components/home/shelf/HeroShelf3D";
import { SectionHeading } from "@/components/home/SectionHeading";
import { ButtonLink } from "@/components/ui/Button";
import { getCachedCategories, getCachedShelf } from "@/services/catalogue.cached";
import type { Category } from "@/types/api";

export default async function HomePage() {
  const [categories, bestsellers] = await Promise.all([getCachedCategories(), getCachedShelf("popularity", 12)]);

  return (
    <>
      {/* ── Hero: 3D bestseller shelf ── */}
      {bestsellers.length > 0 ? (
        <HeroShelf3D books={bestsellers} />
      ) : (
        <section className="mx-auto max-w-[1240px] px-5 py-24 text-center">
          <h1 className="text-[clamp(2.4rem,5vw,4rem)]">Good books, chosen to be read.</h1>
          <ButtonLink href="/shop" size="lg" className="mt-8">
            Browse the shop
          </ButtonLink>
        </section>
      )}

      {/* ── Store promises ── */}
      <section aria-label="How we deliver" className="border-y border-rule bg-linen/60">
        <dl className="mx-auto grid max-w-[1240px] gap-6 px-5 py-9 sm:grid-cols-3 sm:gap-10">
          <StorePromise term="Free delivery above ₹499">Orders below that pay a flat ₹49, wherever you are in India.</StorePromise>
          <StorePromise term="Pay on delivery">Cash on delivery on every order, or pay online if you prefer.</StorePromise>
          <StorePromise term="Change of mind">Cancel any order yourself until it is confirmed for dispatch.</StorePromise>
        </dl>
      </section>

      {/* ── New arrivals: curved reel ── */}
      <Suspense fallback={<div className="h-[60rem]" />}>
        <NewArrivals />
      </Suspense>

      {/* ── Pick a shelf: colour-reveal carousel ── */}
      <Suspense fallback={<div className="h-[100svh] bg-pine" />}>
        <ShelfPickerSection categories={categories} />
      </Suspense>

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
      <Suspense fallback={<div className="mt-24 h-[28rem] bg-night" />}>
        <HindiFeature />
      </Suspense>

      {/* ── Offer ── */}
      <section className="mx-auto max-w-[1240px] px-5 pt-20 sm:pt-24">
        <div className="flex flex-col gap-6 rounded-[1.75rem] bg-pine text-paper px-7 py-9 sm:flex-row sm:items-center sm:justify-between sm:px-12">
          <div>
            <h2 className="text-[clamp(1.6rem,3vw,2.4rem)] text-paper">10% off your first order</h2>
            <p className="mt-2 max-w-md text-paper/75">
              Use code <span className="rounded-md bg-mist px-2 py-0.5 font-semibold tracking-wide text-night">WELCOME10</span> at checkout on orders of ₹399 or more. Saves up to ₹150.
            </p>
          </div>
          <ButtonLink href="/shop" size="lg" className="self-start !bg-paper !text-night hover:!bg-mist sm:self-auto">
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
      <dt className="font-serif text-[1.15rem] text-pine">{term}</dt>
      <dd className="mt-1 text-[0.9rem] text-sage">{children}</dd>
    </div>
  );
}

async function HindiFeature() {
  const books = await getCachedShelf("popularity", 12, "hindi-literature-novels");
  if (books.length < 4) return null;
  return (
    <div className="mt-24">
      <HindiSpatial books={books} />
    </div>
  );
}

async function NewArrivals() {
  const books = await getCachedShelf("newest", 14);
  return <NewArrivalsReel books={books} />;
}

async function ShelfPickerSection({ categories }: { categories: Category[] }) {
  // Har shelf ki sabse popular kitaab uska "cover" banti hai.
  const tops = await Promise.all(categories.map((category) => getCachedShelf("popularity", 1, category.slug)));
  const picks = categories.map((category, index) => ({ category, book: tops[index]?.[0] ?? null }));
  if (picks.length === 0) return null;
  return <ShelfPicker picks={picks} />;
}
