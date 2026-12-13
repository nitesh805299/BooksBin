/**
 * Book details page: cover, details, price, stock, reviews aur same shelf ki doosri books.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BookCard, BookGrid, Stamp } from "@/components/books/BookCard";
import { BookCover } from "@/components/books/BookCover";
import { BookPurchasePanel } from "@/components/books/BookPurchasePanel";
import { Price, Stars } from "@/components/books/Price";
import { ReviewSection } from "@/components/books/ReviewSection";
import { SectionHeading } from "@/components/home/SectionHeading";
import { getBook, getReviews } from "@/services/catalogue.server";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const book = await getBook(id).catch(() => null);
  if (!book) return { title: "Book not found" };
  return { title: `${book.title} by ${book.authorName}`, description: book.description?.slice(0, 160) ?? undefined };
}

export default function BookPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<BookSkeleton />}>
      <BookDetail params={params} />
    </Suspense>
  );
}

async function BookDetail({ params }: { params: Params }) {
  const { id } = await params;
  const book = await getBook(id);
  if (!book) notFound();

  const details = [
    ["Author", book.authorName],
    ["Publisher", book.publisher],
    ["Language", book.language],
    ["ISBN-13", book.isbn13],
    ["ISBN-10", book.isbn10],
    ["Shelf", book.category.name],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));

  return (
    <>
      <div className="mx-auto max-w-[1240px] px-5 pt-8 sm:pt-10">
        <nav aria-label="Breadcrumb" className="text-[0.85rem] text-sage">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/shop" className="hover:text-pine hover:underline">
                Shop
              </Link>
            </li>
            <li aria-hidden>/</li>
            <li>
              <Link href={`/shop?category=${book.category.slug}`} className="hover:text-pine hover:underline">
                {book.category.name}
              </Link>
            </li>
          </ol>
        </nav>

        <div className="mt-8 grid gap-10 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
          <div className="mx-auto w-full max-w-[22rem] md:sticky md:top-28 md:self-start">
            <div className="gb-card watermark-light p-4 shadow-[0_30px_50px_-28px_rgba(15,31,23,0.55)]">
              <div className="relative overflow-hidden rounded-[6px] shadow-[0_18px_30px_-18px_rgba(15,31,23,0.6)]">
                <BookCover title={book.title} authorName={book.authorName} src={book.coverImageUrl} sizes="lg" priority />
                <Stamp />
              </div>
            </div>
          </div>

          <div className="min-w-0">
            <h1 className="text-[clamp(2.1rem,4.5vw,3.3rem)]">{book.title}</h1>
            {book.subtitle && <p className="mt-2 font-serif text-xl text-ink/70 italic">{book.subtitle}</p>}
            <p className="mt-4 text-lg text-ink">
              by{" "}
              <Link href={`/shop?search=${encodeURIComponent(book.authorName)}`} className="font-medium text-pine underline decoration-moss/60 underline-offset-4 hover:decoration-pine">
                {book.authorName}
              </Link>
            </p>
            {book.rating.count > 0 && book.rating.average !== null && (
              <a href="#reviews" className="mt-3 inline-flex items-center gap-2 text-sm text-sage hover:text-pine">
                <Stars value={book.rating.average} className="text-base" />
                {book.rating.average.toFixed(1)} from {book.rating.count} {book.rating.count === 1 ? "review" : "reviews"}
              </a>
            )}

            <div className="mt-8 border-y border-rule py-6">
              <Price sellingPrice={book.sellingPrice} mrp={book.mrp} discountPercent={book.discountPercent} size="lg" />
              <p className="mt-1 text-[0.82rem] text-sage">Inclusive of all taxes. Free delivery above ₹499.</p>
              <BookPurchasePanel book={book} />
            </div>

            {book.description && (
              <section className="mt-10" aria-labelledby="about">
                <h2 id="about" className="text-2xl">
                  About this book
                </h2>
                <div className="mt-4 max-w-[64ch] space-y-4 font-serif text-[1.1rem] leading-[1.75] text-ink/90">
                  {book.description.split(/\n{2,}/).map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                  ))}
                </div>
              </section>
            )}

            <section className="mt-10" aria-labelledby="details">
              <h2 id="details" className="text-2xl">
                Details
              </h2>
              <dl className="mt-4 grid max-w-lg grid-cols-[8rem_1fr] gap-y-2.5 text-[0.92rem]">
                {details.map(([term, value]) => (
                  <div key={term} className="contents">
                    <dt className="text-sage">{term}</dt>
                    <dd className="text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        </div>
      </div>

      <Suspense fallback={null}>
        <Reviews bookId={book.id} title={book.title} rating={book.rating} />
      </Suspense>

      {book.relatedBooks.length > 0 && (
        <section className="mx-auto max-w-[1240px] px-5 pt-20">
          <SectionHeading title={`More from ${book.category.name}`} href={`/shop?category=${book.category.slug}`} linkLabel="See the shelf" />
          <BookGrid className="xl:grid-cols-6">
            {book.relatedBooks.map((related) => (
              <BookCard key={related.id} book={related} />
            ))}
          </BookGrid>
        </section>
      )}
    </>
  );
}

async function Reviews({ bookId, title, rating }: { bookId: string; title: string; rating: { average: number | null; count: number } }) {
  const reviews = await getReviews(bookId).catch(() => []);
  return <ReviewSection bookId={bookId} title={title} reviews={reviews} rating={rating} />;
}

function BookSkeleton() {
  return (
    <div aria-hidden className="mx-auto grid max-w-[1240px] gap-10 px-5 pt-16 md:grid-cols-[0.8fr_1.2fr] lg:gap-20">
      <div className="skeleton mx-auto aspect-[2/3] w-full max-w-[22rem]" />
      <div>
        <div className="skeleton h-12 w-4/5" />
        <div className="skeleton mt-4 h-6 w-1/3" />
        <div className="skeleton mt-10 h-24 w-full" />
        <div className="skeleton mt-8 h-40 w-full" />
      </div>
    </div>
  );
}
