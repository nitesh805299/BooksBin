import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center px-5 py-24 text-center">
      <p className="font-serif text-7xl text-gilt">404</p>
      <h1 className="mt-4 text-4xl">This page is not on our shelves</h1>
      <p className="mt-3 max-w-md text-slate">The link may be old, or the page may have moved.</p>
      <div className="mt-8 flex gap-3">
        <ButtonLink href="/">Go to the home page</ButtonLink>
        <Link href="/shop" className="inline-flex h-11 items-center px-4 font-semibold text-navy underline underline-offset-4">
          Browse books
        </Link>
      </div>
    </main>
  );
}
