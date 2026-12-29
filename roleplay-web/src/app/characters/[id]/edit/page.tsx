import type { Metadata } from "next";
import { RequireAuth } from "@/core/auth/RequireAuth";
import { CharacterEditor } from "@/features/characters/presentation/CharacterEditor";

export const metadata: Metadata = { title: "Edit character", robots: { index: false } };

export default async function EditCharacterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RequireAuth>
      <CharacterEditor characterId={id} />
    </RequireAuth>
  );
}
