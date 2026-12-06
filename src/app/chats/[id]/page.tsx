import type { Metadata } from "next";
import { RequireAuth } from "@/core/auth/RequireAuth";
import { ChatView } from "@/features/chats/presentation/chat/ChatView";

export const metadata: Metadata = { title: "Chat", robots: { index: false } };

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RequireAuth>
      <ChatView chatId={id} />
    </RequireAuth>
  );
}
