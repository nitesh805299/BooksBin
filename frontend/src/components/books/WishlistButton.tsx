"use client";

import { motion } from "motion/react";
import { useStore } from "@/components/providers/StoreProvider";
import { cn } from "@/utils/cn";

export function WishlistButton({ bookId, title, className, size = "md" }: { bookId: string; title: string; className?: string; size?: "md" | "lg" }) {
  const { wishlistIds, toggleWishlist } = useStore();
  const saved = wishlistIds.has(bookId);

  return (
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void toggleWishlist(bookId);
      }}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${title} from wishlist` : `Save ${title} to wishlist`}
      className={cn(
        "grid place-items-center rounded-full transition-colors",
        size === "lg" ? "size-11 border border-navy/20 hover:border-navy/40" : "size-9 bg-paper/90 backdrop-blur hover:bg-paper",
        className,
      )}
    >
      <motion.svg
        viewBox="0 0 24 24"
        className={size === "lg" ? "size-5" : "size-[1.05rem]"}
        // Save karne par dil ek baar "dhadakta" hai — action ka seedha jawab.
        animate={saved ? { scale: [1, 1.28, 1] } : { scale: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        aria-hidden
      >
        <path
          d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z"
          className={cn("transition-[fill,stroke] duration-200", saved ? "fill-[#a3372b] stroke-[#a3372b]" : "fill-transparent stroke-navy")}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </motion.svg>
    </button>
  );
}
