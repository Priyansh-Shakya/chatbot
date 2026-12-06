import { api } from "@/core/api/client";
import type { ContentRating, Page, Tag } from "@/core/api/types";
import type { CharacterCreate, CharacterDetail, CharacterSummary, SortMode } from "../domain/types";

export const BROWSE_PAGE_SIZE = 24;

export interface BrowseParams {
  q?: string;
  tags?: string[];
  sort?: SortMode;
  rating?: ContentRating;
  cursor?: string;
}

export const charactersRepo = {
  browse: (p: BrowseParams) =>
    api<Page<CharacterSummary>>("/characters", {
      query: { q: p.q, tag: p.tags, sort: p.sort, rating: p.rating, cursor: p.cursor, limit: BROWSE_PAGE_SIZE },
    }),
  mine: (cursor?: string) => api<Page<CharacterSummary>>("/me/characters", { query: { cursor, limit: 20 } }),
  get: (id: string) => api<CharacterDetail>(`/characters/${id}`),
  create: (body: CharacterCreate) => api<CharacterDetail>("/characters", { method: "POST", body }),
  remove: (id: string) => api<void>(`/characters/${id}`, { method: "DELETE" }),
  tags: async () => (await api<{ items: Tag[] }>("/tags")).items,
};
