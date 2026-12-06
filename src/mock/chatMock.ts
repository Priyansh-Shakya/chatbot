// Mock chats: turns, swipe variants, per-chat settings, canned replies.
import { ApiError } from "@/core/api/errors";
import type { Chat } from "@/features/chats/domain/types";
import { DEFAULT_CHAT_SETTINGS } from "@/features/chats/domain/types";
import type { Message, Speaker, Turn, TurnVariant, UserLineInput } from "@/features/chats/domain/turns";
import type { CharacterDetail } from "@/features/characters/domain/types";
import { db } from "./db";

const turnsByChat: Record<string, Turn[]> = {};
const variantsByTurn: Record<string, TurnVariant[]> = {};

const id = () => `mk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const now = () => new Date().toISOString();
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

let seeded = false;
export const turnsOf = (chatId: string) => {
  if (!seeded) {
    seeded = true;
    seedAll();
  }
  return (turnsByChat[chatId] ??= []);
};
export const findChat = (chatId: string) => db.chats.find((c) => c.id === chatId);
export const characterOf = (chat: Chat) => db.characters.find((c) => c.id === chat.character.id) as CharacterDetail;
export const settingsOf = (chat: Chat) => chat.settings ?? DEFAULT_CHAT_SETTINGS;

function message(speaker: Speaker, author: "user" | "ai", text: string, position: number): Message {
  return { id: id(), speaker, author, text, visibility: "public", position, created_at: now() };
}

function storeTurn(chatId: string, initiatedBy: Turn["initiated_by"], messages: Message[]): Turn {
  const list = turnsOf(chatId);
  const variant: TurnVariant = { id: id(), index: 1, is_selected: true, messages, model: "mock", created_at: now() };
  const turn: Turn = {
    id: id(),
    chat_id: chatId,
    position: (list[list.length - 1]?.position ?? 0) + 1,
    initiated_by: initiatedBy,
    variant_count: 1,
    selected_variant: variant,
    created_at: now(),
  };
  variantsByTurn[turn.id] = [variant];
  list.push(turn);
  return turn;
}

const memberSpeaker = (m: CharacterDetail["members"][number]): Speaker => ({ type: "member", member_id: m.id, name: m.name });

/** Greeting turn for a brand-new chat. */
export function createGreeting(chat: Chat): Turn {
  const ch = characterOf(chat);
  return storeTurn(chat.id, "ai", [message(memberSpeaker(ch.members[0]), "ai", ch.greeting, 1)]);
}

/** Seeded history so the demo chats open with something in them. */
export function seedHistory(chat: Chat, exchanges: [user: string, ai: string][]) {
  const ch = characterOf(chat);
  const me: Speaker = { type: "persona", name: chat.persona.name };
  createGreeting(chat);
  for (const [u, a] of exchanges) {
    storeTurn(chat.id, "user", [message(me, "user", u, 1)]);
    storeTurn(chat.id, "ai", [message(memberSpeaker(ch.members[0]), "ai", a, 1)]);
  }
}

const ACTIONS = ["*tilts their head*", "*smiles faintly*", "*leans closer*", "*folds their arms*", "*glances away, then back*", "*lets out a slow breath*"];
const SENTENCES = [
  "That is more interesting than I expected.",
  "Go on, I am listening.",
  "You have a habit of surprising me.",
  "Careful, you might actually convince me.",
  "I did not think you would say that out loud.",
  "Then we had better make it count.",
  "Tell me what you want, and do not leave anything out.",
  "Some things are easier to say than to do.",
];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

function reply(chat: Chat, userText: string, avoidMemberId?: string | null): { speaker: Speaker; text: string }[] {
  const ch = characterOf(chat);
  const len = settingsOf(chat).response_length;
  const sentences = len === "short" ? 1 : len === "long" ? 5 : userText.length < 40 ? 1 : userText.length < 140 ? 3 : 5;
  const make = () => `${pick(ACTIONS)} "${Array.from({ length: sentences }, () => pick(SENTENCES)).join(" ")}"`;
  const pool = ch.members.filter((m) => m.id !== avoidMemberId);
  const speakers = (pool.length ? pool : ch.members).slice(0, 2);
  return speakers.map((m) => ({ speaker: memberSpeaker(m), text: make() }));
}

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => (clearTimeout(t), resolve()), { once: true });
  });

type Emit = (e: any) => void;

/** Streams an AI turn. With `existing`, adds a new swipe variant to that turn instead of a new turn. */
async function streamReply(chat: Chat, userText: string, avoid: string | null | undefined, emit: Emit, signal?: AbortSignal, existing?: Turn) {
  const lines = reply(chat, userText, avoid);
  const turnId = existing?.id ?? id();
  const variantId = id();
  const variantIndex = existing ? existing.variant_count + 1 : 1;
  emit({ event: "turn.started", data: { turn_id: turnId, variant_id: variantId, variant_index: variantIndex } });
  await wait(450, signal);

  const messages: Message[] = [];
  for (const [i, line] of lines.entries()) {
    const mid = id();
    emit({ event: "line.started", data: { message_id: mid, speaker: line.speaker, visibility: "public" } });
    for (const word of line.text.split(/(?<= )/)) {
      if (signal?.aborted) return;
      emit({ event: "line.delta", data: { message_id: mid, text: word } });
      await wait(28, signal);
    }
    emit({ event: "line.completed", data: { message_id: mid, text: line.text } });
    messages.push({ ...message(line.speaker, "ai", line.text, i + 1), id: mid });
    await wait(200, signal);
  }
  if (signal?.aborted) return;

  const variant: TurnVariant = { id: variantId, index: variantIndex, is_selected: true, messages, model: "mock", created_at: now() };
  let turn: Turn;
  if (existing) {
    (variantsByTurn[existing.id] ??= []).forEach((v) => (v.is_selected = false));
    variantsByTurn[existing.id].push(variant);
    turn = existing;
    turn.variant_count = variantIndex;
    turn.selected_variant = variant;
  } else {
    const list = turnsOf(chat.id);
    turn = { id: turnId, chat_id: chat.id, position: (list[list.length - 1]?.position ?? 0) + 1, initiated_by: "ai", variant_count: 1, selected_variant: variant, created_at: now() };
    variantsByTurn[turnId] = [variant];
    list.push(turn);
  }
  chat.message_count += messages.length;
  chat.last_message_at = now();
  chat.last_message_preview = messages[0]?.text.slice(0, 200) ?? null;
  emit({ event: "turn.completed", data: { turn: clone(turn) } });
}

export async function mockStream(path: string, body: { lines?: UserLineInput[]; respond?: boolean } | undefined, emit: Emit, signal?: AbortSignal) {
  await wait(250, signal);
  let m: RegExpMatchArray | null;

  if ((m = path.match(/^\/chats\/([^/]+)\/turns$/))) {
    const chat = findChat(m[1]);
    if (!chat) throw new ApiError(404, "not_found", "Chat not found.");
    const lines = body?.lines ?? [];
    let userText = "";
    let avoid: string | null | undefined;
    if (lines.length) {
      const msgs = lines.map((l, i) => message(l.speaker ?? { type: "persona", name: chat.persona.name }, "user", l.text, i + 1));
      userText = lines.map((l) => l.text).join(" ");
      avoid = lines[lines.length - 1].speaker?.member_id; // the character the user is writing as does not answer themselves
      const t = storeTurn(chat.id, "user", msgs);
      chat.message_count += msgs.length;
      emit({ event: "user_turn.saved", data: { turn: clone(t) } });
    }
    if (body?.respond !== false) await streamReply(chat, userText, avoid, emit, signal);
    return;
  }

  if ((m = path.match(/^\/chats\/([^/]+)\/turns\/([^/]+)\/regenerate$/))) {
    const chat = findChat(m[1]);
    const turn = turnsOf(m[1]).find((t) => t.id === m![2]);
    if (!chat || !turn) throw new ApiError(404, "not_found", "Turn not found.");
    await streamReply(chat, "", null, emit, signal, turn);
    return;
  }
  throw new ApiError(404, "not_found", `Mock mode: no stream for ${path}`);
}

/** Non-streaming chat endpoints. Returns { handled: false } when the path is not a chat route. */
export function handleChat(method: string, path: string, q: Record<string, any>, body: any, matureOn: boolean): { handled: boolean; value?: unknown } {
  const hit = (value?: unknown) => ({ handled: true, value });
  let m: RegExpMatchArray | null;
  const notFound = () => new ApiError(404, "not_found", "Not found.");

  if ((m = path.match(/^\/chats\/([^/]+)$/))) {
    const chat = findChat(m[1]);
    if (!chat) throw notFound();
    if (method === "GET") {
      if (chat.mode === "mature" && !matureOn) throw new ApiError(403, "mature_mode_disabled", "Mature mode is off.");
      return hit(clone({ ...chat, settings: settingsOf(chat) }));
    }
    if (method === "PATCH") {
      if (typeof body.title === "string") chat.title = body.title;
      if (typeof body.pinned === "boolean") chat.pinned = body.pinned;
      if (typeof body.archived === "boolean") chat.archived = body.archived;
      if (body.settings) chat.settings = { ...settingsOf(chat), ...body.settings };
      return hit(clone({ ...chat, settings: settingsOf(chat) }));
    }
    if (method === "DELETE") {
      db.chats = db.chats.filter((c) => c.id !== chat.id);
      delete turnsByChat[chat.id];
      return hit();
    }
  }

  if (method === "GET" && (m = path.match(/^\/chats\/([^/]+)\/turns$/))) {
    const all = turnsOf(m[1]);
    const limit = Number(q.limit) || 40;
    const offset = Number(q.cursor) || 0;
    const end = all.length - offset;
    const start = Math.max(0, end - limit);
    return hit({ items: clone(all.slice(start, end)), next_cursor: start > 0 ? String(offset + limit) : null });
  }
  if ((m = path.match(/^\/chats\/([^/]+)\/turns\/([^/]+)$/)) && method === "DELETE") {
    const all = turnsOf(m[1]);
    const i = all.findIndex((t) => t.id === m![2]);
    if (i < 0) throw notFound();
    all.splice(i);
    return hit();
  }
  if (method === "GET" && (m = path.match(/^\/chats\/([^/]+)\/turns\/([^/]+)\/variants$/))) {
    return hit({ items: clone(variantsByTurn[m[2]] ?? []) });
  }
  if (method === "PUT" && (m = path.match(/^\/chats\/([^/]+)\/turns\/([^/]+)\/selected-variant$/))) {
    const turn = turnsOf(m[1]).find((t) => t.id === m![2]);
    const vs = variantsByTurn[m[2]] ?? [];
    const v = vs.find((x) => x.id === body.variant_id);
    if (!turn || !v) throw notFound();
    vs.forEach((x) => (x.is_selected = x.id === v.id));
    turn.selected_variant = v;
    return hit(clone(turn));
  }
  return { handled: false };
}

const HISTORY: Record<string, [string, string][]> = {
  "chat-4": [
    ["Where are you headed after this?", '*She tightens the bandage and finally meets your eyes.* "Wherever the road is quiet. Hold still, this will sting."'],
  ],
  "chat-5": [
    ["Is the manuscript really gone?", '*Ashworth steeples his fingers.* "Gone is a strong word. Misplaced, with intent. Tell me who held the key."'],
    ["Only the inspector.", '"Elementary? No. But you are getting warmer."'],
  ],
  "chat-9": [
    ["I should not have come.", '*The mask slips, just slightly.* "You were not supposed to notice."'],
  ],
  "chat-12": [
    ["What is the plan, Tomo?", '"Tomo, that is NOT what I meant by a plan!" *Hana crosses her arms.*'],
  ],
};

function seedAll() {
  for (const chat of db.chats) {
    const h = HISTORY[chat.id];
    if (h) seedHistory(chat, h);
    else createGreeting(chat);
  }
}
