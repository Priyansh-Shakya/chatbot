import type { AssetRef, ContentRating, Tag, UserSummary, Uuid } from "@/core/api/types";

export type Visibility = "private" | "unlisted" | "public";
export type CharacterStatus = "draft" | "pending_review" | "active" | "removed";
export type SortMode = "trending" | "popular" | "new";

export interface CharacterBrief {
  id: Uuid;
  name: string;
  image?: AssetRef | null;
}

export interface CharacterSummary extends CharacterBrief {
  tagline: string;
  content_rating: ContentRating;
  visibility: Visibility;
  status: CharacterStatus;
  tags: Tag[];
  creator: UserSummary;
  chat_count: number;
  favorite_count: number;
  is_favorite: boolean;
  created_at: string;
}

/** One person inside a character (a character can hold a whole cast). */
export interface CharacterMember {
  id: Uuid;
  name: string;
  avatar?: AssetRef | null;
  age: number;
  appearance: string;
  /** Only returned to the creator. */
  personality?: string;
  behavior?: string;
  sort_order: number;
  present_at_start: boolean;
}

export interface CharacterDetail extends CharacterSummary {
  scenario: string;
  greeting: string;
  example_dialogue?: string;
  members: CharacterMember[];
  is_owner: boolean;
  updated_at: string;
}

export interface MemberInput {
  name: string;
  age: number;
  appearance?: string;
  personality?: string;
  behavior?: string;
  avatar_asset_id?: string | null;
  sort_order?: number;
  present_at_start?: boolean;
}

export interface CharacterCreate {
  name: string;
  tagline: string;
  scenario: string;
  greeting: string;
  example_dialogue?: string;
  image_asset_id?: string | null;
  content_rating: ContentRating;
  visibility?: Visibility;
  tag_slugs?: string[];
  members: MemberInput[];
}

export interface CharacterUpdate {
  name?: string;
  tagline?: string;
  scenario?: string;
  greeting?: string;
  example_dialogue?: string;
  image_asset_id?: string | null;
  content_rating?: ContentRating;
  visibility?: Visibility;
  tag_slugs?: string[];
}

export const isMature = (c: { content_rating: ContentRating }) => c.content_rating === "mature";
