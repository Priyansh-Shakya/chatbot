import type { Metadata } from "next";
import { RequireAuth } from "@/core/auth/RequireAuth";
import { ChatsView } from "@/features/chats/presentation/ChatsView";

export const metadata: Metadata = { title: "Chats", robots: { index: false } };

export default function ChatsPage() {
  return (
    <RequireAuth>
      <ChatsView />
    </RequireAuth>
  );
}
