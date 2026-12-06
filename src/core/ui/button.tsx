import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/core/utils/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

/** Class string so <Link> can look like a button too. */
export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-medium transition-colors",
    "disabled:pointer-events-none disabled:opacity-50",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
    size === "sm" ? "h-8 px-3" : "h-10 px-4",
    variant === "primary" && "bg-accent text-accentfg hover:opacity-90",
    variant === "secondary" && "border border-line bg-surface2 text-fg hover:bg-line/50",
    variant === "ghost" && "text-fg hover:bg-surface2",
    variant === "danger" && "bg-danger text-white hover:opacity-90",
    extra,
  );
}

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}
