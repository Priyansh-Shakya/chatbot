"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { errorMessage } from "@/core/api/client";
import { useAuth } from "@/core/auth/AuthProvider";
import { useTheme } from "@/core/theme/ThemeProvider";
import { THEMES } from "@/core/theme/themes";
import { Button } from "@/core/ui/button";
import { cn } from "@/core/utils/cn";
import { MatureSwitch } from "./MatureSwitch";
import { useDeleteAccount, useUpdateProfile } from "./hooks";

export function SettingsView() {
  const router = useRouter();
  const { userId, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const update = useUpdateProfile();
  const remove = useDeleteAccount();
  const [error, setError] = useState<string | null>(null);

  async function deleteAccount() {
    if (!window.confirm("Delete your account and everything in it? This cannot be undone.")) return;
    setError(null);
    try {
      await remove.mutateAsync();
      await signOut();
      router.replace("/");
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <div className="max-w-2xl space-y-8">
      <h1 className="text-2xl font-bold">Settings</h1>

      <section className="space-y-3">
        <h2 className="font-semibold">Theme</h2>
        <div className="grid grid-cols-2 gap-3">
          {THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setTheme(t.id);
                if (userId) update.mutate({ theme: t.id });
              }}
              aria-pressed={theme === t.id}
              className={cn(
                "rounded-2xl border bg-surface p-4 text-left transition-colors hover:bg-surface2",
                theme === t.id ? "border-accent" : "border-line",
              )}
            >
              <div className="mb-3 flex">
                {t.swatch.map((c) => (
                  <span key={c} className="-ml-1 h-6 w-6 rounded-full border border-line first:ml-0" style={{ background: c }} />
                ))}
              </div>
              <div className="font-medium">{t.label}</div>
              <div className="text-xs text-muted">{t.blurb}</div>
            </button>
          ))}
        </div>
        {!userId && <p className="text-xs text-muted">Sign in to keep your theme on every device.</p>}
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Content</h2>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <MatureSwitch />
          <p className="mt-2 text-xs text-muted">Also available on the home page. Adults only.</p>
        </div>
      </section>

      {userId && (
        <section className="space-y-3">
          <h2 className="font-semibold text-danger">Danger zone</h2>
          <div className="rounded-2xl border border-danger/40 p-4">
            <p className="mb-3 text-sm text-muted">Deleting your account removes your characters, personas and chats.</p>
            <Button variant="danger" onClick={deleteAccount} disabled={remove.isPending}>
              Delete account
            </Button>
            {error && <p className="mt-2 text-sm text-danger">{error}</p>}
          </div>
        </section>
      )}
    </div>
  );
}
