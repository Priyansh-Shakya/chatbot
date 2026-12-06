"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CirclePlus, Home, MessageCircle, Settings, User, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { env } from "@/core/config/env";
import { useAuth } from "@/core/auth/AuthProvider";
import { Avatar } from "@/core/ui/misc";
import { buttonClass } from "@/core/ui/button";
import { cn } from "@/core/utils/cn";
import { useProfile } from "@/features/profile/presentation/hooks";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/characters/new", label: "Create", icon: CirclePlus },
  { href: "/chats", label: "Chats", icon: MessageCircle },
  { href: "/me", label: "Profile", icon: User },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/**
 * Responsive frame. Phones: top bar + bottom navigation. md+: left rail
 * (icons only at md, icons + labels from lg). One set of NAV items drives both.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { session, loading } = useAuth();
  const { data: profile } = useProfile();

  if (pathname.startsWith("/login")) return <>{children}</>;
  // The chat screen brings its own app bar and composer, so it drops the top bar, bottom nav and padding.
  const immersive = /^\/chats\/[^/]+$/.test(pathname);

  return (
    <div className="min-h-dvh md:pl-20 lg:pl-60">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-20 flex-col border-r border-line bg-surface px-3 py-4 md:flex lg:w-60">
        <Link href="/" className="mb-6 flex items-center justify-center px-2 text-lg font-bold lg:justify-start">
          <span className="lg:hidden">{env.siteName.charAt(0)}</span>
          <span className="hidden lg:inline">{env.siteName}</span>
        </Link>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => (
            <RailLink key={href} href={href} label={label} Icon={Icon} active={isActive(pathname, href)} />
          ))}
        </nav>
        <RailLink href="/settings" label="Settings" Icon={Settings} active={isActive(pathname, "/settings")} />
      </aside>

      <div className="flex min-h-dvh flex-col">
        <header className={cn("sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-canvas/85 px-4 backdrop-blur md:px-6", immersive && "hidden")}>
          <Link href="/" className="text-lg font-bold md:invisible">
            {env.siteName}
          </Link>
          {loading ? null : session ? (
            <Link href="/me" aria-label="Profile">
              <Avatar name={profile?.name ?? "Me"} size="sm" />
            </Link>
          ) : (
            <Link href={`/login?next=${encodeURIComponent(pathname)}`} className={buttonClass("primary", "sm")}>
              Sign in
            </Link>
          )}
        </header>
        <main className={cn("mx-auto w-full max-w-7xl flex-1", !immersive && "px-4 pb-28 pt-4 md:px-6 md:pb-10")}>{children}</main>
      </div>

      <nav className={cn("fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden", immersive && "hidden")}>
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px]", active ? "text-accent" : "text-muted")}
            >
              <Icon size={22} />
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function RailLink({ href, label, Icon, active }: { href: string; label: string; Icon: LucideIcon; active: boolean }) {
  return (
    <Link
      href={href}
      title={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center justify-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors lg:justify-start",
        active ? "bg-surface2 text-fg" : "text-muted hover:bg-surface2 hover:text-fg",
      )}
    >
      <Icon size={20} />
      <span className="hidden lg:inline">{label}</span>
    </Link>
  );
}
