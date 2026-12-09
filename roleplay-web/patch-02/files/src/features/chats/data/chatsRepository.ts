import { api } from "@/core/api/client";
import { streamSse } from "@/core/api/sse";
import type { Page } from "@/core/api/types";
import type { Chat, ChatCreate, ChatCreated, ChatUpdate } from "../domain/types";
import type { SendTurnRequest, StreamEvent, Turn, TurnVariant } from "../domain/turns";

export const chatsRepo = {
  list: (limit: number, cursor?: string) => api<Page<Chat>>("/chats", { query: { limit, cursor } }),
  create: (body: ChatCreate) => api<ChatCreated>("/chats", { method: "POST", body }),
  get: (id: string) => api<Chat>(`/chats/${id}`),
  update: (id: string, body: ChatUpdate) => api<Chat>(`/chats/${id}`, { method: "PATCH", body }),
  remove: (id: string) => api(`/chats/${id}`, { method: "DELETE" }),

  /** Assumed order: newest page first; `cursor` walks back in time. The UI sorts by position either way. */
  turns: (id: string, limit: number, cursor?: string) =>
    api<Page<Turn>>(`/chats/${id}/turns`, { query: { limit, cursor } }),
  variants: (id: string, turnId: string) =>
    api<{ items: TurnVariant[] }>(`/chats/${id}/turns/${turnId}/variants`),
  selectVariant: (id: string, turnId: string, variantId: string) =>
    api<Turn>(`/chats/${id}/turns/${turnId}/selected-variant`, { method: "PUT", body: { variant_id: variantId } }),
  rewind: (id: string, turnId: string) => api(`/chats/${id}/turns/${turnId}`, { method: "DELETE" }),

  send: (id: string, body: SendTurnRequest, onEvent: (e: StreamEvent) => void, signal?: AbortSignal) =>
    streamSse(`/chats/${id}/turns`, { body, signal }, onEvent),
  regenerate: (id: string, turnId: string, onEvent: (e: StreamEvent) => void, signal?: AbortSignal) =>
    streamSse(`/chats/${id}/turns/${turnId}/regenerate`, { signal }, onEvent),
};
