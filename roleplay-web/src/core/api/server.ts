import { env } from "@/core/config/env";

/** Anonymous GET for server components (SEO pages). Returns null on any failure. */
export async function serverGet<T>(path: string, revalidate = 60): Promise<T | null> {
  if (env.useMock) {
    const { mockRequest } = await import("@/mock/handler");
    const url = new URL(path, "http://mock");
    try {
      return await mockRequest<T>(url.pathname, { query: Object.fromEntries(url.searchParams) });
    } catch {
      return null;
    }
  }
  try {
    const res = await fetch(env.apiUrl + path, {
      headers: { Accept: "application/json" },
      next: { revalidate },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}
