// Shapes shared by several features. Mirrors docs/openapi.yaml.
export type Uuid = string;
export type Timestamp = string;
export type ContentRating = "general" | "mature";
export type AssetKind = "avatar" | "cover" | "persona" | "character_image" | "reference_sheet";

export interface AssetRef {
  id: Uuid;
  url: string;
  expires_at: Timestamp;
  width?: number | null;
  height?: number | null;
  mime_type?: string;
  moderation_status: "pending" | "approved" | "rejected";
}

export interface UserSummary {
  id: Uuid;
  name: string;
  avatar?: AssetRef | null;
}

export interface Tag {
  slug: string;
  label: string;
  kind: string;
  is_adult: boolean;
}

export interface Page<T> {
  items: T[];
  next_cursor?: string | null;
}
