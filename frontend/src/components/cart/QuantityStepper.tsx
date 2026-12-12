"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/utils/cn";

export function QuantityStepper({
  value,
  max,
  onChange,
  disabled,
  label,
  className,
}: {
  value: number;
  max: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  label: string;
  className?: string;
}) {
  return (
    <div className={cn("inline-flex h-9 items-center rounded-full border border-rule bg-white/60", className)} role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={disabled || value <= 1} className="grid size-9 place-items-center rounded-full text-navy transition-colors hover:bg-navy/5 disabled:opacity-30" aria-label="Decrease quantity">
        <Minus className="size-3.5" />
      </button>
      <span className="min-w-6 text-center text-sm font-semibold text-navy tabular-nums" aria-live="polite">
        {value}
      </span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={disabled || value >= max} className="grid size-9 place-items-center rounded-full text-navy transition-colors hover:bg-navy/5 disabled:opacity-30" aria-label="Increase quantity">
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}
