import { env } from "@/core/config/env";
import { getAccessToken } from "@/core/auth/supabase";
import { ApiError } from "./errors";

export { ApiError };

type QueryValue = string | number | boolean | string[] | null | undefined;

export interface ApiOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  skipAuth?: boolean;
}

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const url = new URL(env.apiUrl + path);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      if (Array.isArray(value)) value.forEach((v) => url.searchParams.append(key, v));
      else url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

/** Browser-side call to the FastAPI backend. Attaches the Supabase token when signed in. */
export async function api<T = void>(path: string, opts: ApiOptions = {}): Promise<T> {
  // The one switch between real API and mock data (USE_MOCK in .env.local).
  if (env.useMock) {
    const { mockRequest } = await import("@/mock/handler");
    return mockRequest<T>(path, opts);
  }
  const headers: Record<string, string> = { Accept: "application/json", ...opts.headers };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (!opts.skipAuth) {
    const token = await getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method: opts.method ?? "GET",
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: opts.signal,
    });
  } catch {
    throw new ApiError(0, "network_error", "Cannot reach the server. Check your connection.");
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      data?.message ?? (typeof data?.detail === "string" ? data.detail : res.statusText);
    const details =
      data?.details ?? (data?.detail && typeof data.detail === "object" ? data.detail : undefined);
    throw new ApiError(res.status, data?.code ?? "internal_error", message, details);
  }
  return data as T;
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : "Something went wrong.";
}
