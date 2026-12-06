// NEXT_PUBLIC_* must be referenced literally so Next can inline them.
export const env = {
  apiUrl: (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, ""),
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  useMock: process.env.NEXT_PUBLIC_USE_MOCK === "true",
  siteName: process.env.NEXT_PUBLIC_SITE_NAME ?? "Roleplay",
};
