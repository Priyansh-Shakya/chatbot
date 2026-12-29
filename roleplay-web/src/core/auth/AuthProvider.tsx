"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { env } from "@/core/config/env";
import { authApi } from "./authApi";
import { getStoredSession, setStoredSession, type StoredSession } from "./sessionStore";

interface AuthState {
  session: StoredSession | null;
  userId: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, data?: Record<string, any>) => Promise<{ needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
  signInMock: () => void;
}

const MOCK_SESSION: StoredSession = { access_token: "mock", user: { id: "mock-user", email: "mock@example.com" } };

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [session, setSession] = useState<StoredSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (env.useMock) {
      setSession(MOCK_SESSION);
      setLoading(false);
      return;
    }

    const stored = getStoredSession();
    if (stored) {
      authApi.getMe()
        .then((user) => {
          if (user) {
            const updated = { ...stored, user };
            setSession(updated);
            setStoredSession(updated);
          } else {
            setSession(stored);
          }
        })
        .catch(() => {
          const current = getStoredSession();
          if (stored.refresh_token && current?.refresh_token === stored.refresh_token) {
            authApi.refresh(current.refresh_token)
              .then((res) => {
                const now = Math.floor(Date.now() / 1000);
                const newStored: StoredSession = {
                  access_token: res.access_token,
                  refresh_token: res.refresh_token ?? stored.refresh_token,
                  expires_at: res.expires_at ?? (res.expires_in ? now + res.expires_in : now + 3600),
                  user: res.user ?? stored.user,
                };
                setSession(newStored);
                setStoredSession(newStored);
              })
              .catch(() => {
                setSession(null);
                setStoredSession(null);
              });
          } else if (current) {
            setSession(current);
          } else {
            setSession(null);
            setStoredSession(null);
          }
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      session,
      userId: session?.user?.id ?? session?.user?.sub ?? null,
      loading,
      signInMock: () => setSession(MOCK_SESSION),
      signIn: async (email, password) => {
        const res = await authApi.signin(email, password);
        const now = Math.floor(Date.now() / 1000);
        const newSession: StoredSession = {
          access_token: res.access_token,
          refresh_token: res.refresh_token,
          expires_at: res.expires_at ?? (res.expires_in ? now + res.expires_in : now + 3600),
          user: res.user,
        };
        setStoredSession(newSession);
        setSession(newSession);
        qc.clear();
      },
      signUp: async (email, password, data) => {
        const res = await authApi.signup(email, password, data);
        if (res.access_token) {
          const now = Math.floor(Date.now() / 1000);
          const newSession: StoredSession = {
            access_token: res.access_token,
            refresh_token: res.refresh_token,
            expires_at: res.expires_at ?? (res.expires_in ? now + res.expires_in : now + 3600),
            user: res.user,
          };
          setStoredSession(newSession);
          setSession(newSession);
          qc.clear();
          return { needsConfirmation: false };
        }
        return { needsConfirmation: true };
      },
      signOut: async () => {
        try {
          if (!env.useMock) {
            await authApi.logout();
          }
        } catch {
          // ignore
        }
        setStoredSession(null);
        setSession(null);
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
