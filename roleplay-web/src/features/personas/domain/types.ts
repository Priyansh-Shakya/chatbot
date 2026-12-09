import type { AssetRef } from "@/core/api/types";

export interface PersonaSummary {
  id: string;
  name: string;
  avatar?: AssetRef | null;
}

export interface Persona extends PersonaSummary {
  behavior: string;
  appearance: string;
  age: number;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface PersonaInput {
  name: string;
  age: number;
  behavior?: string;
  appearance?: string;
  avatar_asset_id?: string | null;
  is_default?: boolean;
}
