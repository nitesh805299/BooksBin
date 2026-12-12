import { formatINR } from "@/utils/format";
import { cn } from "@/utils/cn";

export function Price({ sellingPrice, mrp, discountPercent, size = "md" }: { sellingPrice: string; mrp: string; discountPercent: number; size?: "md" | "lg" }) {
  return (
    <span className={cn("inline-flex flex-wrap items-baseline gap-x-2", size === "lg" ? "text-2xl" : "text-[0.95rem]")}>
      <span className="font-semibold text-navy tabular-nums">{formatINR(sellingPrice)}</span>
      {discountPercent > 0 && (
        <>
          <span className={cn("text-slate line-through tabular-nums", size === "lg" ? "text-base" : "text-[0.8rem]")}>
            <span className="sr-only">MRP </span>
            {formatINR(mrp)}
          </span>
          <span className={cn("font-medium text-gilt", size === "lg" ? "text-base" : "text-[0.8rem]")}>{discountPercent}% off</span>
        </>
      )}
    </span>
  );
}

export function Stars({ value, className }: { value: number; className?: string }) {
  const rounded = Math.round(value * 2) / 2;
  return (
    <span className={cn("inline-flex text-gilt", className)} aria-label={`Rated ${value} out of 5`} role="img">
      {[1, 2, 3, 4, 5].map((star) => (
        <svg key={star} viewBox="0 0 20 20" className="size-[1em]" aria-hidden>
          <defs>
            <linearGradient id={`half-${star}`}>
              <stop offset="50%" stopColor="currentColor" />
              <stop offset="50%" stopColor="currentColor" stopOpacity="0.22" />
            </linearGradient>
          </defs>
          <path
            d="M10 1.8l2.47 5.2 5.7.68-4.2 3.9 1.1 5.63L10 14.4l-5.07 2.8 1.1-5.62-4.2-3.9 5.7-.69z"
            fill={rounded >= star ? "currentColor" : rounded >= star - 0.5 ? `url(#half-${star})` : "currentColor"}
            fillOpacity={rounded >= star - 0.5 ? 1 : 0.22}
          />
        </svg>
      ))}
    </span>
  );
}

export function StockNote({ inStock, lowStock, availableStock }: { inStock: boolean; lowStock: boolean; availableStock: number }) {
  if (!inStock) return <span className="text-[0.8rem] font-medium text-danger">Out of stock</span>;
  if (lowStock) return <span className="text-[0.8rem] font-medium text-gilt">Only {availableStock} left</span>;
  return null;
}
