"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { env } from "@/core/config/env";
import { getSupabase, isSupabaseConfigured } from "./supabase";

interface AuthState {
  session: Session | null;
  userId: string | null;
  loading: boolean;
  signOut: () => Promise<void>;
  /** Mock mode only: pretend to sign in as the demo user. */
  signInMock: () => void;
}

const MOCK_SESSION = { access_token: "mock", user: { id: "mock-user" } } as unknown as Session;

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (env.useMock) {
      setSession(MOCK_SESSION); // starts signed in as the demo user
      setLoading(false);
      return;
    }
    // Anonymous browsing must keep working even if Supabase env vars are missing.
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    const sb = getSupabase();
    sb.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = sb.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      session,
      userId: session?.user.id ?? null,
      loading,
      signInMock: () => setSession(MOCK_SESSION),
      signOut: async () => {
        if (env.useMock) setSession(null);
        else if (isSupabaseConfigured()) await getSupabase().auth.signOut();
        qc.clear();
      },
    }),
    [session, loading, qc],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
