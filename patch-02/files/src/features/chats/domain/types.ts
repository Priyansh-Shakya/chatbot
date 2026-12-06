import type { ContentRating } from "@/core/api/types";
import type { CharacterBrief } from "@/features/characters/domain/types";
import type { PersonaSummary } from "@/features/personas/domain/types";
import type { Turn } from "./turns";

export type ResponseLength = "short" | "long" | "adaptive";

/** Per-chat preferences (contract addition: Chat.settings + ChatUpdate.settings). */
export interface ChatSettings {
  images_enabled: boolean;
  response_length: ResponseLength;
}

export const DEFAULT_CHAT_SETTINGS: ChatSettings = { images_enabled: true, response_length: "adaptive" };

export interface ChatUpdate {
  title?: string;
  pinned?: boolean;
  archived?: boolean;
  settings?: Partial<ChatSettings>;
}

export interface Chat {
  id: string;
  character: CharacterBrief;
  persona: PersonaSummary;
  title?: string | null;
  mode: ContentRating;
  settings?: ChatSettings;
  pinned: boolean;
  archived: boolean;
  last_message_at?: string | null;
  last_message_preview?: string | null;
  message_count: number;
  created_at: string;
}

export interface ChatCreate {
  character_id: string;
  persona_id: string;
  mode?: ContentRating;
}

export interface ChatCreated {
  chat: Chat;
  initial_turn: Turn;
}
