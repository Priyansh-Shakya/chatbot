import { serverGet } from "@/core/api/server";
import type { Page } from "@/core/api/types";
import { BROWSE_PAGE_SIZE } from "@/features/characters/data/charactersRepository";
import type { CharacterSummary } from "@/features/characters/domain/types";
import { BrowseView } from "@/features/characters/presentation/BrowseView";

export const revalidate = 60;

/** Server-rendered first page of general characters, so crawlers get real HTML. */
export default async function HomePage() {
  const initial = await serverGet<Page<CharacterSummary>>(`/characters?rating=general&sort=trending&limit=${BROWSE_PAGE_SIZE}`);
  return <BrowseView initial={initial ?? undefined} />;
}
