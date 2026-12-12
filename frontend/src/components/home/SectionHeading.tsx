import Link from "next/link";
import type { ReactNode } from "react";

export function SectionHeading({ title, children, href, linkLabel }: { title: string; children?: ReactNode; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <div className="max-w-xl">
        <h2 className="text-[clamp(1.7rem,3.2vw,2.4rem)]">{title}</h2>
        {children && <p className="mt-2 text-slate">{children}</p>}
      </div>
      {href && linkLabel && (
        <Link href={href} className="text-[0.92rem] font-semibold text-navy underline decoration-gilt/60 decoration-1 underline-offset-[6px] transition-colors hover:decoration-navy">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}
