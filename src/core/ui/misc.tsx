import type { ReactNode } from "react";
import { cn } from "@/core/utils/cn";

/** Plain <img>: asset URLs are signed and expire, so Next's image optimizer would just cache stale ones. */
export function Img({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return <img src={src} alt={alt} loading="lazy" decoding="async" className={className} />;
}

const AVATAR_SIZES = { sm: "h-8 w-8 text-xs", md: "h-12 w-12 text-base", lg: "h-20 w-20 text-2xl" };

export function Avatar({
  src,
  name,
  size = "md",
  className,
}: {
  src?: string | null;
  name: string;
  size?: keyof typeof AVATAR_SIZES;
  className?: string;
}) {
  const box = cn("shrink-0 overflow-hidden rounded-full bg-surface2", AVATAR_SIZES[size], className);
  if (src) return <Img src={src} alt={name} className={cn(box, "object-cover")} />;
  return (
    <div className={cn(box, "grid place-items-center font-semibold text-muted")} aria-label={name}>
      {name.trim().charAt(0).toUpperCase() || "?"}
    </div>
  );
}

export function Badge({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "mature" | "accent" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold leading-none",
        tone === "default" && "bg-surface2 text-muted",
        tone === "mature" && "bg-danger text-white",
        tone === "accent" && "bg-accent text-accentfg",
      )}
    >
      {children}
    </span>
  );
}

export function Chip({ active, onClick, children }: { active?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors",
        active ? "border-accent bg-accent text-accentfg" : "border-line bg-surface text-fg hover:bg-surface2",
      )}
    >
      {children}
    </button>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-surface2", className)} />;
}

export function Spinner() {
  return <div className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-accent" role="status" aria-label="Loading" />;
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      <p className="font-medium">{title}</p>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm">
      <span>{message}</span>
      {onRetry && (
        <button onClick={onRetry} className="font-medium underline">
          Retry
        </button>
      )}
    </div>
  );
}
