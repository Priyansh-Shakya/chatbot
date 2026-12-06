import type { Metadata } from "next";
import { RequireAuth } from "@/core/auth/RequireAuth";
import { CharacterEditor } from "@/features/characters/presentation/CharacterEditor";

export const metadata: Metadata = { title: "Create a character", robots: { index: false } };

export default function NewCharacterPage() {
  return (
    <RequireAuth>
      <CharacterEditor />
    </RequireAuth>
  );
}
