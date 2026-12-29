import type { ContentRating } from "@/core/api/types";
import type { CharacterBrief, Visibility } from "@/features/characters/domain/types";
import type { PersonaSummary } from "@/features/personas/domain/types";

export type ResponseLength = "short" | "long" | "adaptive";

export interface ChatCharacter extends CharacterBrief {
  content_rating: ContentRating;
  visibility: Visibility;
  chat_count: number;
}

export interface ChatUpdate {
  pinned?: boolean;
  archived?: boolean;
  response_length?: ResponseLength;
}

export interface Chat {
  id: string;
  character_id: string;
  persona_id: string | null;
  character: ChatCharacter;
  persona: PersonaSummary | null;
  mode: ContentRating;
  response_length: ResponseLength | null;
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
