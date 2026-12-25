import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/core/config/env";
import { getStoredSession, setStoredSession, type StoredSession } from "./sessionStore";
import { authApi } from "./authApi";

let client: SupabaseClient | null = null;
let refreshPromise: Promise<string | null> | null = null;

export const isSupabaseConfigured = () => Boolean(env.supabaseUrl && env.supabaseAnonKey);

export function getSupabase(): SupabaseClient {
  if (!client) {
    if (!isSupabaseConfigured()) throw new Error("Supabase env vars are missing (see .env.example).");
    client = createClient(env.supabaseUrl, env.supabaseAnonKey);
  }
  return client;
}

export async function getAccessToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const session = getStoredSession();
  if (!session || !session.access_token) return null;

  const now = Math.floor(Date.now() / 1000);
  // Check if token expires within 60 seconds
  if (session.expires_at && session.expires_at < now + 60) {
    if (!session.refresh_token) {
      setStoredSession(null);
      return null;
    }

    // Mutex lock: deduplicate concurrent refresh requests
    if (!refreshPromise) {
      refreshPromise = (async () => {
        try {
          const res = await authApi.refresh(session.refresh_token!);
          const freshNow = Math.floor(Date.now() / 1000);
          const expiresIn = Number(res.expires_in) || 3600;
          const newSession: StoredSession = {
            access_token: res.access_token,
            refresh_token: res.refresh_token ?? session.refresh_token,
            expires_at: res.expires_at ?? (freshNow + expiresIn),
            user: res.user ?? session.user,
          };
          setStoredSession(newSession);
          return newSession.access_token;
        } catch (err) {
          setStoredSession(null);
          return null;
        } finally {
          refreshPromise = null;
        }
      })();
    }
    return refreshPromise;
  }

  return session.access_token;
}
