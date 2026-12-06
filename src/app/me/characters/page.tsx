import type { Metadata } from "next";
import { RequireAuth } from "@/core/auth/RequireAuth";
import { MyCharactersView } from "@/features/characters/presentation/MyCharactersView";

export const metadata: Metadata = { title: "My characters", robots: { index: false } };

export default function MyCharactersPage() {
  return (
    <RequireAuth>
      <MyCharactersView />
    </RequireAuth>
  );
}
