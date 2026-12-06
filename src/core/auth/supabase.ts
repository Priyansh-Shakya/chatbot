import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/core/config/env";

let client: SupabaseClient | null = null;

export const isSupabaseConfigured = () => Boolean(env.supabaseUrl && env.supabaseAnonKey);

export function getSupabase(): SupabaseClient {
  if (!client) {
    if (!isSupabaseConfigured()) throw new Error("Supabase env vars are missing (see .env.example).");
    client = createClient(env.supabaseUrl, env.supabaseAnonKey);
  }
  return client;
}

export async function getAccessToken(): Promise<string | null> {
  if (typeof window === "undefined" || !isSupabaseConfigured()) return null;
  const { data } = await getSupabase().auth.getSession();
  return data.session?.access_token ?? null;
}
