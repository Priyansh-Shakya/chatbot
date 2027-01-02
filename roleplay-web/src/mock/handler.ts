// In-memory fake backend. Mirrors the endpoints the app uses today (see docs/openapi.yaml).
// State lives in memory: mutations (create persona, toggle mature, ...) persist until you refresh.
import { ApiError } from "@/core/api/errors";
import type { ApiOptions } from "@/core/api/client";
import type { AssetRef } from "@/core/api/types";
import type { CharacterDetail, CharacterSummary } from "@/features/characters/domain/types";
import type { Chat } from "@/features/chats/domain/types";
import type { Persona } from "@/features/personas/domain/types";
import { asset } from "./art";
import { createGreeting, handleChat } from "./chatMock";
import { db } from "./db";
import { ME_ID, TAGS } from "./seed";
import { assets } from "./upload";

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const uid = () => `mock-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const matureOn = () => db.profile.adult_mode_enabled && !!db.profile.age_confirmed_at;
const assetFor = (id?: string | null): AssetRef | null => {
  const url = id ? assets.get(id) : undefined;
  return id && url ? asset(id, url) : null;
};

function toSummary(c: CharacterDetail): CharacterSummary {
  const { scenario, greeting, example_dialogue, members, is_owner, updated_at, ...summary } = c;
  return summary;
}

/** What the current viewer may see: only the owner gets personality and example dialogue. */
function viewOf(c: CharacterDetail): CharacterDetail {
  const owner = c.creator.id === ME_ID;
  const v = clone(c);
  v.is_owner = owner;
  if (!owner) {
    delete v.example_dialogue;
    v.members = v.members.map(({ personality, ...m }) => m);
  }
  return v;
}

function page<T>(items: T[], q: Record<string, any>, def = 20) {
  const limit = Number(q.limit) || def;
  const start = Number(q.cursor) || 0;
  return {
    items: clone(items.slice(start, start + limit)),
    next_cursor: start + limit < items.length ? String(start + limit) : null,
  };
}

const notFound = () => new ApiError(404, "not_found", "Not found.");
const invalid = (message: string) => new ApiError(422, "validation_error", message);

export async function mockRequest<T>(path: string, opts: Pick<ApiOptions, "method" | "body" | "query"> = {}): Promise<T> {
  await delay(180);
  return handle(opts.method ?? "GET", path, (opts.query ?? {}) as Record<string, any>, opts.body as any) as T;
}

function handle(method: string, path: string, q: Record<string, any>, body: any): unknown {
  let m: RegExpMatchArray | null;

  // ---- account
  if (method === "GET" && path === "/me") return clone(db.profile);
  if (method === "PATCH" && path === "/me") {
    if (body.adult_mode_enabled && !db.profile.age_confirmed_at) {
      throw new ApiError(403, "age_confirmation_required", "Confirm your age first.");
    }
    for (const k of ["name", "theme", "locale", "adult_mode_enabled"]) if (k in body) (db.profile as any)[k] = body[k];
    return clone(db.profile);
  }
  if (method === "DELETE" && path === "/me") return undefined;
  if (method === "POST" && path === "/me/age-confirmation") {
    db.profile.age_confirmed_at = new Date().toISOString();
    return clone(db.profile);
  }
  if (method === "GET" && path === "/me/usage") return clone(db.usage);
  if (method === "GET" && path === "/me/characters") {
    return page(db.characters.filter((c) => c.creator.id === ME_ID).map(toSummary), q);
  }

  // ---- tags and characters
  if (method === "GET" && path === "/tags") {
    const items = TAGS.filter((t) => (matureOn() || !t.is_adult) && (!q.kind || t.kind === q.kind));
    return { items: clone(items) };
  }
  if (method === "GET" && path === "/characters") {
    const tags: string[] = q.tag === undefined ? [] : Array.isArray(q.tag) ? q.tag : [q.tag];
    const needle = String(q.q ?? "").toLowerCase();
    let list = db.characters.filter((c) => c.visibility === "public" && c.status === "active");
    if (!matureOn() || q.rating === "general") list = list.filter((c) => c.content_rating === "general");
    if (needle) {
      list = list.filter((c) => [c.name, c.tagline, c.creator.name, ...c.tags.map((t) => t.label)].join(" ").toLowerCase().includes(needle));
    }
    if (tags.length) list = list.filter((c) => tags.every((s) => c.tags.some((t) => t.slug === s)));
    const sort = q.sort ?? "trending";
    list = [...list].sort(
      sort === "popular"
        ? (a, b) => b.favorite_count - a.favorite_count
        : sort === "new"
          ? (a, b) => b.created_at.localeCompare(a.created_at)
          : (a, b) => b.chat_count - a.chat_count,
    );
    return page(list.map(toSummary), q, 24);
  }
  if (method === "POST" && path === "/characters") {
    if (!body.members?.length) throw invalid("A character needs at least one member.");
    if (body.members.some((x: any) => !(Number(x.age) >= 18))) throw invalid("Every member must be 18 or older.");
    if (typeof body.greeting !== "string" || !body.greeting.trim()) throw invalid("Opening message is required.");
    if (body.content_rating === "mature" && !matureOn()) throw new ApiError(403, "mature_mode_disabled", "Turn on mature mode first.");
    const now = new Date().toISOString();
    const id = uid();
    const c: CharacterDetail = {
      id,
      name: body.name,
      image: assetFor(body.image_asset_id),
      tagline: body.tagline,
      content_rating: body.content_rating,
      visibility: body.visibility ?? "private",
      status: "active",
      tags: TAGS.filter((t) => (body.tag_slugs ?? []).includes(t.slug)),
      creator: { id: ME_ID, name: db.profile.name },
      chat_count: 0,
      favorite_count: 0,
      is_favorite: false,
      created_at: now,
      scenario: body.scenario,
      greeting: body.greeting.trim(),
      example_dialogue: body.example_dialogue,
      members: body.members.map((x: any, i: number) => ({
        id: `${id}-m${i}`,
        name: x.name,
        avatar: assetFor(x.avatar_asset_id),
        age: x.age,
        appearance: x.appearance ?? "",
        personality: x.personality,
        sort_order: x.sort_order ?? i,
        present_at_start: x.present_at_start ?? true,
      })),
      is_owner: true,
      updated_at: now,
    };
    db.characters.unshift(c);
    return viewOf(c);
  }
  if ((m = path.match(/^\/characters\/([^/]+)$/))) {
    const c = db.characters.find((x) => x.id === m![1]);
    const owner = c?.creator.id === ME_ID;
    if (method === "GET") {
      if (!c || (c.visibility === "private" && !owner)) throw notFound();
      if (c.content_rating === "mature" && !matureOn()) throw new ApiError(403, "mature_mode_disabled", "Mature mode is off.");
      return viewOf(c);
    }
    if (method === "DELETE") {
      if (!c || !owner) throw notFound();
      db.characters = db.characters.filter((x) => x.id !== c.id);
      return undefined;
    }
  }

  // ---- personas
  if (method === "GET" && path === "/personas") return { items: clone(db.personas) };
  if (method === "POST" && path === "/personas") {
    if (!body.name?.trim()) throw invalid("Name is required.");
    if (!(Number(body.age) >= 18)) throw invalid("Personas must be 18 or older.");
    const now = new Date().toISOString();
    const p: Persona = {
      id: uid(),
      name: body.name,
      avatar: assetFor(body.avatar_asset_id),
      behavior: body.behavior ?? "",
      appearance: body.appearance ?? "",
      age: Number(body.age),
      is_default: !!body.is_default || db.personas.length === 0,
      created_at: now,
      updated_at: now,
    };
    if (p.is_default) db.personas.forEach((x) => (x.is_default = false));
    db.personas.push(p);
    return clone(p);
  }
  if ((m = path.match(/^\/personas\/([^/]+)$/))) {
    const p = db.personas.find((x) => x.id === m![1]);
    if (!p) throw notFound();
    if (method === "PATCH") {
      if ("age" in body && !(Number(body.age) >= 18)) throw invalid("Personas must be 18 or older.");
      for (const k of ["name", "behavior", "appearance", "age"]) if (k in body) (p as any)[k] = body[k];
      if ("avatar_asset_id" in body) p.avatar = assetFor(body.avatar_asset_id);
      if (body.is_default) db.personas.forEach((x) => (x.is_default = x.id === p.id));
      p.updated_at = new Date().toISOString();
      return clone(p);
    }
    if (method === "DELETE") {
      db.personas = db.personas.filter((x) => x.id !== p.id);
      return undefined;
    }
  }

  // ---- chats
  if (method === "GET" && path === "/chats") {
    const list: Chat[] = db.chats
      .filter((c) => !c.archived)
      .sort((a, b) => (b.last_message_at ?? "").localeCompare(a.last_message_at ?? ""));
    return page(list, q);
  }
  if (method === "POST" && path === "/chats") {
    const ch = db.characters.find((c) => c.id === body.character_id);
    const p = db.personas.find((x) => x.id === body.persona_id);
    if (!ch || !p) throw notFound();
    if (!ch.greeting.trim()) throw new ApiError(409, "missing_greeting", "Character has no opening message.");
    if ((body.mode === "mature" || ch.content_rating === "mature") && !matureOn()) {
      throw new ApiError(403, "mature_mode_disabled", "Mature mode is off.");
    }
    const now = new Date().toISOString();
    const chat: Chat = {
      id: uid(),
      character_id: ch.id,
      persona_id: p.id,
      character: {
        id: ch.id,
        name: ch.name,
        image: ch.image,
        content_rating: ch.content_rating,
        visibility: ch.visibility,
        chat_count: ch.chat_count,
      },
      persona: { id: p.id, name: p.name, avatar: p.avatar },
      mode: body.mode ?? ch.content_rating,
      response_length: "adaptive",
      pinned: false,
      archived: false,
      last_message_at: now,
      last_message_preview: ch.greeting,
      message_count: 1,
      created_at: now,
    };
    db.chats.unshift(chat);
    ch.chat_count += 1;
    createGreeting(chat);
    return clone(chat);
  }

  const chatRoute = handleChat(method, path, q, body, matureOn());
  if (chatRoute.handled) return chatRoute.value;

  throw new ApiError(404, "not_found", `Mock mode: no handler for ${method} ${path}`);
}
