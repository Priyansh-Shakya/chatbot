import type { ThemeId } from "@/core/theme/themes";

export interface Profile {
  id: string;
  name: string;
  email?: string;
  theme: ThemeId;
  locale: string;
  adult_mode_enabled: boolean;
  age_confirmed_at?: string | null;
  plan_code: string;
  created_at: string;
}

export type ProfileUpdate = Partial<Pick<Profile, "name" | "theme" | "locale" | "adult_mode_enabled">>;

export interface Meter {
  used: number;
  limit?: number | null;
}

export interface Usage {
  messages: Meter;
  images: Meter;
  messages_resets_at?: string;
  images_resets_at?: string;
}
