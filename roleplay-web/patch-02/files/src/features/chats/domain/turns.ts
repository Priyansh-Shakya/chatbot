import type { Uuid } from "@/core/api/types";

export type SpeakerType = "persona" | "member" | "narrator" | "npc";
export interface Speaker {
  type: SpeakerType;
  member_id?: Uuid | null;
  name?: string;
}

export type Visibility = "public" | "whisper" | "hidden";

export interface Message {
  id: Uuid;
  speaker: Speaker;
  author: "user" | "ai";
  text: string;
  visibility: Visibility;
  audience?: string[];
  edited?: boolean;
  position: number;
  created_at: string;
}

export interface TurnVariant {
  id: Uuid;
  index: number;
  is_selected: boolean;
  messages: Message[];
  model?: string | null;
  created_at: string;
}

export interface Turn {
  id: Uuid;
  chat_id: Uuid;
  position: number;
  initiated_by: "user" | "ai" | "system";
  variant_count: number;
  selected_variant: TurnVariant;
  created_at: string;
}

export interface UserLineInput {
  speaker?: Speaker;
  text: string;
  visibility?: Visibility;
  audience?: string[];
}

export interface SendTurnRequest {
  lines: UserLineInput[];
  respond?: boolean;
  request_image?: boolean;
}

/** A line that is still arriving over the stream. */
export interface LiveLine {
  id: Uuid;
  speaker: Speaker;
  visibility: Visibility;
  text: string;
}

/** SSE events (see StreamEvent* in docs/openapi.yaml). */
export type StreamEvent =
  | { event: "user_turn.saved"; data: { turn: Turn } }
  | { event: "turn.started"; data: { turn_id: Uuid; variant_id: Uuid; variant_index: number } }
  | { event: "line.started"; data: { message_id: Uuid; speaker: Speaker; visibility: Visibility; audience?: string[] } }
  | { event: "line.delta"; data: { message_id: Uuid; text: string } }
  | { event: "line.completed"; data: { message_id: Uuid; text: string } }
  | { event: "state.updated"; data: { state: unknown } }
  | { event: "image.queued"; data: { image: unknown } }
  | { event: "turn.completed"; data: { turn: Turn; usage?: unknown } }
  | { event: "error"; data: { code: string; message: string } };
