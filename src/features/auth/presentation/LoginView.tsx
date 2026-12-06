"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { env } from "@/core/config/env";
import { errorMessage } from "@/core/api/client";
import { useAuth } from "@/core/auth/AuthProvider";
import { getSupabase, isSupabaseConfigured } from "@/core/auth/supabase";
import { Button } from "@/core/ui/button";
import { Field, Input } from "@/core/ui/form";
import { cn } from "@/core/utils/cn";

/** Only allow same-site redirects after login. */
function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export function LoginView() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const { session, signInMock } = useAuth();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (session) router.replace(next);
  }, [session, next, router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const auth = getSupabase().auth;
      if (mode === "in") {
        const { error: err } = await auth.signInWithPassword({ email, password });
        if (err) throw err;
      } else {
        const { data, error: err } = await auth.signUp({ email, password });
        if (err) throw err;
        if (!data.session) setNotice("Check your email to confirm your account, then sign in.");
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setError(null);
    try {
      const { error: err } = await getSupabase().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}${next}` },
      });
      if (err) throw err;
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-sm space-y-5 rounded-2xl border border-line bg-surface p-6">
        <div className="text-center">
          <Link href="/" className="text-xl font-bold">
            {env.siteName}
          </Link>
          <p className="mt-1 text-sm text-muted">{mode === "in" ? "Welcome back" : "Create your account"}</p>
        </div>

        {env.useMock ? (
          <div className="space-y-3">
            <p className="text-sm text-muted">Mock mode is on, so no backend or account is needed.</p>
            <Button className="w-full" onClick={signInMock}>
              Continue as demo user
            </Button>
          </div>
        ) : !isSupabaseConfigured() ? (
          <p className="text-sm text-danger">Sign-in isn't configured. Set the Supabase variables in .env.local.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 rounded-xl bg-surface2 p-1 text-sm">
              {(["in", "up"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={cn("rounded-lg py-1.5 font-medium", mode === m ? "bg-surface text-fg" : "text-muted")}
                >
                  {m === "in" ? "Sign in" : "Sign up"}
                </button>
              ))}
            </div>

            <form onSubmit={submit} className="space-y-3">
              <Field label="Email">
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
              </Field>
              <Field label="Password">
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === "in" ? "current-password" : "new-password"}
                  minLength={8}
                  required
                />
              </Field>
              {error && <p className="text-sm text-danger">{error}</p>}
              {notice && <p className="text-sm text-muted">{notice}</p>}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}
              </Button>
            </form>

            <Button variant="secondary" className="w-full" onClick={google}>
              Continue with Google
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
