import { env } from "@/core/config/env";
import { getAccessToken } from "@/core/auth/supabase";
import type { StreamEvent } from "@/features/chats/domain/turns";
import { ApiError } from "@/core/api/errors";

interface SseOptions {
  body?: unknown;
  signal?: AbortSignal;
}

/** POST that answers with text/event-stream. Calls onEvent for each event until the stream ends. */
export async function streamSse(path: string, opts: SseOptions, onEvent: (e: StreamEvent) => void): Promise<void> {
  if (env.useMock) {
    const { mockStream } = await import("@/mock/stream");
    return mockStream(path, opts.body as any, onEvent, opts.signal);
  }
  const headers: Record<string, string> = { Accept: "text/event-stream", "Content-Type": "application/json" };
  const token = await getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(env.apiUrl + path, {
      method: "POST",
      headers,
      body: JSON.stringify(opts.body ?? {}),
      signal: opts.signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") return;
    throw new ApiError(0, "network_error", "Cannot reach the server. Check your connection.");
  }
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => null);
    throw new ApiError(res.status, data?.code ?? "internal_error", data?.message ?? res.statusText, data?.details);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() ?? "";
      for (const frame of frames) {
        let event = "message";
        const data: string[] = [];
        for (const line of frame.split(/\r?\n/)) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
        }
        if (!data.length) continue;
        try {
          onEvent({ event, data: JSON.parse(data.join("\n")) } as StreamEvent);
        } catch {
          /* ignore a malformed frame */
        }
      }
    }
  } catch (e) {
    if ((e as Error).name !== "AbortError") throw e;
  }
}
