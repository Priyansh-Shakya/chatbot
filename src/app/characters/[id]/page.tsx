import type { Metadata } from "next";
import { serverGet } from "@/core/api/server";
import type { CharacterDetail } from "@/features/characters/domain/types";
import { CharacterDetailView } from "@/features/characters/presentation/CharacterDetailView";

type Props = { params: Promise<{ id: string }> };

export const revalidate = 60;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const c = await serverGet<CharacterDetail>(`/characters/${id}`);
  // Anonymous fetch failed => private, mature or missing. Keep it out of search results.
  if (!c) return { title: "Character", robots: { index: false } };
  return {
    title: c.name,
    description: c.tagline,
    openGraph: { title: c.name, description: c.tagline, type: "website" },
    robots: c.visibility === "public" ? undefined : { index: false },
  };
}

export default async function CharacterPage({ params }: Props) {
  const { id } = await params;
  const initial = await serverGet<CharacterDetail>(`/characters/${id}`);
  return <CharacterDetailView id={id} initial={initial} />;
}
