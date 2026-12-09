import type { Metadata } from "next";
import { RequireAuth } from "@/core/auth/RequireAuth";
import { PersonasView } from "@/features/personas/presentation/PersonasView";

export const metadata: Metadata = { title: "My personas", robots: { index: false } };

export default function PersonasPage() {
  return (
    <RequireAuth>
      <PersonasView />
    </RequireAuth>
  );
}
