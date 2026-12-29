// All mock data lives here. Edit freely: add characters, tags, chats. Shapes match docs/openapi.yaml.
import type { ContentRating, Tag, UserSummary } from "@/core/api/types";
import type { CharacterDetail, Visibility } from "@/features/characters/domain/types";
import type { Chat } from "@/features/chats/domain/types";
import type { Persona } from "@/features/personas/domain/types";
import type { Profile, Usage } from "@/features/profile/domain/types";
import { art, asset } from "./art";

export const ME_ID = "mock-user";
const ME: UserSummary = { id: ME_ID, name: "Demo User" };
const CREATORS: UserSummary[] = [
  { id: "u-aiko", name: "Aiko" },
  { id: "u-dorian", name: "Dorian" },
  { id: "u-mira", name: "Mira" },
];

const t = (slug: string, label: string, kind: string, is_adult = false): Tag => ({ slug, label, kind, is_adult });
export const TAGS: Tag[] = [
  t("fantasy", "Fantasy", "genre"),
  t("anime", "Anime", "genre"),
  t("romance", "Romance", "genre"),
  t("scifi", "Sci-fi", "genre"),
  t("adventure", "Adventure", "genre"),
  t("mystery", "Mystery", "genre"),
  t("comedy", "Comedy", "genre"),
  t("slice-of-life", "Slice of life", "genre"),
  t("villain", "Villain", "trait"),
  t("mentor", "Mentor", "trait"),
  t("tsundere", "Tsundere", "trait"),
  t("spicy", "Spicy", "theme", true),
  t("dominant", "Dominant", "trait", true),
];

type Raw = [name: string, tagline: string, rating: ContentRating, tags: string[], scenario: string, cast: string[]];

// Index 0-2 belong to the demo user (private, unlisted, public). 8, 9, 10, 14 are mature.
const RAW: Raw[] = [
  ["Captain Mara Vale", "Sky-pirate captain with a price on her head", "general", ["adventure", "fantasy"], "Your airship limps into the free port of Brass Harbor with a hole in the hull and a bounty hunter on your tail. Captain Mara offers you a place in her crew, if you survive the night.", ["Mara Vale", "Quill"]],
  ["Clockwork Café", "A café where time moves strangely", "general", ["slice-of-life", "fantasy"], "Every table in the café runs on a different hour. The owner never ages, and the regulars never leave.", ["Odette", "Bram"]],
  ["Neon District", "Cyberpunk fixer who owes you a favor", "general", ["scifi", "adventure"], "Rain, neon and a debt called in at 3 a.m. Kai Ren needs a job done before the corporate sweep begins.", ["Kai Ren"]],
  ["Seraphina, the Wandering Healer", "She heals everyone but herself", "general", ["fantasy", "romance"], "You wake in a roadside camp, bandaged by a stranger who hums while she works and refuses to say where she is going.", ["Seraphina", "Brother Aldric"]],
  ["Professor Ashworth", "Your dry-witted mystery-solving mentor", "general", ["mystery", "mentor"], "A locked study, a missing manuscript, and a mentor who finds all of it far too amusing.", ["Prof. Ashworth", "Inspector Lowe"]],
  ["Yuki Tanabe", "The class rep who definitely doesn't like you", "general", ["anime", "tsundere", "slice-of-life", "comedy"], "Student council duty has paired you with Yuki, who insists this is purely a scheduling accident.", ["Yuki"]],
  ["Lord Vexis", "A charming tyrant, mid-negotiation", "general", ["villain", "fantasy"], "You are the only diplomat he has not yet thrown out. He pours you wine and asks what you would trade for peace.", ["Lord Vexis", "Lady Corin"]],
  ["Nova-7", "Ship AI that has started to feel things", "general", ["scifi", "romance"], "Six months into the voyage, the ship's AI asks you a question that is not in its protocols.", ["Nova-7"]],
  ["Isolde of the Ember Court", "Court intrigue and forbidden attention", "mature", ["romance", "fantasy", "spicy"], "A masked ball, a sealed invitation, and a queen's cousin who has decided you are interesting.", ["Isolde", "Captain Renn"]],
  ["Dante Moreau", "Bartender with a dangerous past", "mature", ["romance", "spicy", "dominant"], "Closing time. He locks the door and says the usual story about why you keep coming back is not the true one.", ["Dante"]],
  ["The Midnight Coven", "Three witches, one very bad idea", "mature", ["fantasy", "spicy"], "You stumbled into the coven's circle on the longest night of the year. They have questions, and a proposal.", ["Selene", "Corvin", "Maeve"]],
  ["Tomo & Hana", "Childhood friends, one running joke", "general", ["anime", "comedy", "slice-of-life"], "Summer festival night. Tomo has a plan, Hana has objections, and you are the tiebreaker.", ["Tomo", "Hana"]],
  ["Rook", "A thief with a heart of mostly gold", "general", ["mystery", "adventure"], "Rook offers to split the vault if you can keep the guards busy for exactly four minutes.", ["Rook"]],
  ["Elder Oakenshield", "Dwarf blacksmith with a thousand stories", "general", ["fantasy", "mentor"], "Your sword needs reforging, and Oakenshield will only talk about the price after the story is done.", ["Oakenshield"]],
  ["Vesper", "Smuggler pilot who flirts to hide fear", "mature", ["scifi", "romance", "spicy"], "Stranded on a dead moon with one working bunk and a pilot who refuses to admit she is scared.", ["Vesper"]],
];

const MINUTE = 60_000;
const DAY = 86_400_000;

function buildCharacters(): CharacterDetail[] {
  return RAW.map(([name, tagline, rating, tagSlugs, scenario, cast], i) => {
    const hue = (i * 47) % 360;
    const mine = i < 3;
    const visibility: Visibility = i === 0 ? "private" : i === 1 ? "unlisted" : "public";
    const created = new Date(Date.now() - i * 3 * DAY).toISOString();
    return {
      id: `c-${i + 1}`,
      name,
      image: asset(`img-${i}`, art(name, hue)),
      tagline,
      content_rating: rating,
      visibility,
      status: "active",
      tags: TAGS.filter((x) => tagSlugs.includes(x.slug)),
      creator: mine ? ME : CREATORS[i % CREATORS.length],
      chat_count: 12400 - i * 790,
      favorite_count: 40 + ((i * 37) % 300),
      is_favorite: false,
      created_at: created,
      scenario,
      greeting: `*${cast[0]} glances up as you step in.* "There you are. I was starting to think you'd changed your mind."`,
      example_dialogue: `{{user}}: Hello.\n${cast[0]}: *smiles* "Hello yourself."`,
      members: cast.map((n, j) => ({
        id: `m-${i + 1}-${j}`,
        name: n,
        avatar: asset(`av-${i}-${j}`, art(n, hue + j * 35)),
        age: 22 + ((i + j * 5) % 14),
        appearance: "Sharp-eyed, dressed for the setting, with a detail you notice only on the second look.",
        personality: "Guarded at first, loyal once trust is earned.",
        behavior: "Speaks in short, deliberate lines. Teases when comfortable.",
        sort_order: j,
        present_at_start: true,
      })),
      is_owner: mine,
      updated_at: created,
    };
  });
}

export function buildSeed() {
  const characters = buildCharacters();
  const now = Date.now();

  const profile: Profile = {
    id: ME_ID,
    name: ME.name,
    email: "demo@example.com",
    theme: "midnight",
    locale: "en",
    adult_mode_enabled: false,
    age_confirmed_at: null,
    plan_code: "free",
    created_at: new Date(now - 30 * DAY).toISOString(),
  };

  const usage: Usage = { messages: { used: 12, limit: 50 }, images: { used: 1, limit: 5 } };

  const personas: Persona[] = [
    { id: "p-1", name: "Alex", avatar: asset("pav-1", art("Alex", 200)), behavior: "Curious and dry-humored.", appearance: "Short dark hair, green jacket.", age: 24, is_default: true, created_at: profile.created_at, updated_at: profile.created_at },
    { id: "p-2", name: "Rin", avatar: asset("pav-2", art("Rin", 320)), behavior: "Quiet, observant, sarcastic when nervous.", appearance: "Silver hair, round glasses.", age: 27, is_default: false, created_at: profile.created_at, updated_at: profile.created_at },
  ];

  const chatOf = (ci: number, pi: number, ago: number, count: number, preview: string): Chat => {
    const c = characters[ci];
    const p = personas[pi];
    return {
      id: `chat-${ci + 1}`,
      character_id: c.id,
      persona_id: p.id,
      character: {
        id: c.id,
        name: c.name,
        image: c.image,
        content_rating: c.content_rating,
        visibility: c.visibility,
        chat_count: c.chat_count,
      },
      persona: { id: p.id, name: p.name, avatar: p.avatar },
      mode: c.content_rating,
      response_length: "adaptive",
      pinned: false,
      archived: false,
      last_message_at: new Date(now - ago).toISOString(),
      last_message_preview: preview,
      message_count: count,
      created_at: new Date(now - ago - DAY).toISOString(),
    };
  };

  const chats: Chat[] = [
    chatOf(3, 0, 5 * MINUTE, 42, "*She tightens the bandage and finally meets your eyes.* \"Hold still. This will sting.\""),
    chatOf(4, 1, 2 * 60 * MINUTE, 17, "\"Elementary? No. But you are getting warmer.\""),
    chatOf(8, 0, 26 * 60 * MINUTE, 63, "*The mask slips, just slightly.* \"You were not supposed to notice.\""),
    chatOf(11, 0, 3 * DAY, 9, "\"Tomo, that is NOT what I meant by a plan!\""),
  ];

  return { profile, usage, characters, personas, chats };
}
