import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { cn } from "@/utils/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "light" | "glass";
type Size = "sm" | "md" | "lg";

const base =
  "btn-fx inline-flex items-center justify-center gap-2 rounded-full font-semibold disabled:pointer-events-none disabled:opacity-50 select-none whitespace-nowrap";

const variants: Record<Variant, string> = {
  primary: "bg-[linear-gradient(135deg,#1e3a2e,#2f4d3a_55%,#3e5a3f)] text-paper shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,0_8px_18px_-10px_rgba(15,31,23,0.6)] hover:shadow-[0_1px_0_rgba(255,255,255,0.15)_inset,0_14px_26px_-10px_rgba(30,58,46,0.75)]",
  secondary: "border border-pine/25 bg-white/40 text-pine hover:border-pine hover:bg-pine hover:text-paper hover:shadow-[0_12px_22px_-12px_rgba(30,58,46,0.6)]",
  ghost: "text-pine hover:bg-pine/10",
  light: "bg-white text-night shadow-[0_10px_24px_-12px_rgba(0,0,0,0.6)] hover:bg-mist hover:shadow-[0_16px_30px_-12px_rgba(0,0,0,0.7)]",
  glass: "border border-white/25 bg-white/10 text-white hover:border-white/60 hover:bg-white/20",
  danger: "border border-danger/30 text-danger hover:bg-danger hover:text-white hover:shadow-[0_12px_22px_-12px_rgba(163,55,43,0.6)]",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-5 text-[0.95rem]",
  lg: "h-13 px-7 text-base",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  children: ReactNode;
}

export function Button({ variant = "primary", size = "md", loading = false, className, children, disabled, type = "button", ...props }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} disabled={disabled || loading} aria-busy={loading} {...props}>
      {loading && <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden />}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
