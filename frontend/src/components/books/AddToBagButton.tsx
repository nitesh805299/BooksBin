"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Plus } from "lucide-react";
import { useState } from "react";
import { useStore } from "@/components/providers/StoreProvider";
import { Button } from "@/components/ui/Button";
import { cn } from "@/utils/cn";

/**
 * "Add to bag". Compact version book cards par ek gol "+" button hai; full version
 * book page par. Add hone par icon ek pal ke liye ✓ ban jaata hai (feedback).
 */
export function AddToBagButton({
  bookId,
  title,
  disabled,
  compact = false,
  quantity = 1,
  className,
}: {
  bookId: string;
  title: string;
  disabled?: boolean;
  compact?: boolean;
  quantity?: number;
  className?: string;
}) {
  const { addToCart } = useStore();
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");

  async function add() {
    setState("busy");
    const ok = await addToCart(bookId, quantity);
    setState(ok ? "done" : "idle");
    if (ok) setTimeout(() => setState("idle"), 1400);
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={add}
        disabled={disabled || state === "busy"}
        aria-label={disabled ? `${title} is out of stock` : `Add ${title} to bag`}
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full border border-navy/15 text-navy transition-colors hover:border-navy hover:bg-navy hover:text-paper disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-navy",
          state === "done" && "border-success bg-success text-paper hover:border-success hover:bg-success",
          className,
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={state === "done" ? "done" : "add"} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} transition={{ duration: 0.15 }}>
            {state === "done" ? <Check className="size-4" /> : <Plus className="size-4" />}
          </motion.span>
        </AnimatePresence>
      </button>
    );
  }

  return (
    <Button size="lg" onClick={add} disabled={disabled} loading={state === "busy"} className={cn("min-w-48", className)}>
      {disabled ? "Out of stock" : state === "done" ? "Added to bag" : "Add to bag"}
    </Button>
  );
}
