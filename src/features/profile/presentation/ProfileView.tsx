"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, LogOut, Settings, Sparkles, Users } from "lucide-react";
import { errorMessage } from "@/core/api/client";
import { useAuth } from "@/core/auth/AuthProvider";
import { Avatar, Badge, ErrorNote, Skeleton } from "@/core/ui/misc";
import { Button } from "@/core/ui/button";
import { Input } from "@/core/ui/form";
import { useProfile, useUpdateProfile, useUsage } from "./hooks";

function MeterBar({ label, used, limit }: { label: string; used: number; limit?: number | null }) {
  const pct = limit ? Math.min(100, (used / limit) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="text-muted">{limit ? `${used} / ${limit}` : `${used} · unlimited`}</span>
      </div>
      {limit ? (
        <div className="mt-1.5 h-2 rounded-full bg-surface2">
          <div className="h-2 rounded-full bg-accent" style={{ width: `${pct}%` }} />
        </div>
      ) : null}
    </div>
  );
}

const LINKS = [
  { href: "/me/characters", label: "My characters", icon: Sparkles },
  { href: "/me/personas", label: "My personas", icon: Users },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function ProfileView() {
  const router = useRouter();
  const { signOut } = useAuth();
  const profile = useProfile();
  const usage = useUsage();
  const update = useUpdateProfile();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile.data) setName(profile.data.name);
  }, [profile.data]);

  if (profile.isPending) return <Skeleton className="h-64 w-full max-w-xl" />;
  if (profile.isError) return <ErrorNote message={errorMessage(profile.error)} onRetry={() => profile.refetch()} />;
  const me = profile.data;
  const dirty = name.trim() !== "" && name.trim() !== me.name;

  async function save() {
    setError(null);
    try {
      await update.mutateAsync({ name: name.trim() });
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <div className="max-w-xl space-y-6">
      <section className="rounded-2xl border border-line bg-surface p-5">
        <div className="flex items-center gap-4">
          <Avatar name={me.name} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex gap-2">
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label="Display name" />
              {dirty && (
                <Button onClick={save} disabled={update.isPending}>
                  Save
                </Button>
              )}
            </div>
            <p className="mt-1 truncate text-sm text-muted">{me.email}</p>
            <div className="mt-2">
              <Badge tone="accent">{me.plan_code}</Badge>
            </div>
          </div>
        </div>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      </section>

      <section className="space-y-4 rounded-2xl border border-line bg-surface p-5">
        <h2 className="font-semibold">Usage</h2>
        {usage.data ? (
          <>
            <MeterBar label="Messages today" used={usage.data.messages.used} limit={usage.data.messages.limit} />
            <MeterBar label="Images this month" used={usage.data.images.used} limit={usage.data.images.limit} />
          </>
        ) : (
          <Skeleton className="h-12" />
        )}
      </section>

      <nav className="overflow-hidden rounded-2xl border border-line bg-surface">
        {LINKS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-3 border-b border-line px-5 py-3.5 last:border-b-0 hover:bg-surface2">
            <Icon size={18} className="text-muted" />
            <span className="flex-1">{label}</span>
            <ChevronRight size={16} className="text-muted" />
          </Link>
        ))}
      </nav>

      <Button
        variant="secondary"
        onClick={async () => {
          await signOut();
          router.replace("/");
        }}
      >
        <LogOut size={16} /> Sign out
      </Button>
    </div>
  );
}
