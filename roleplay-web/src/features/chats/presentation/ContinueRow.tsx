"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/core/auth/AuthProvider";
import { Avatar, Badge, Skeleton } from "@/core/ui/misc";
import { timeAgo } from "@/core/utils/time";
import { useMatureMode } from "@/features/profile/presentation/useMatureMode";
import { useChats } from "./hooks";

/** Horizontally scrollable strip of recent chats, newest activity first. Signed-in users only. */
export function ContinueRow() {
  const { userId } = useAuth();
  const mature = useMatureMode();
  const chats = useChats(20);

  useEffect(() => {
    const missingCharacter = chats.data?.pages.flatMap((page) => page.items).filter((chat) => !chat.character) ?? [];
    if (missingCharacter.length > 0) {
      console.debug("[ContinueRow] Chat rows are missing character details", {
        count: missingCharacter.length,
        chatIds: missingCharacter.map((chat) => chat.id),
      });
    }
  }, [chats.data]);

  if (!userId) return null;
  if (chats.isPending) return <Skeleton className="h-24 w-full" />;

  const items = (chats.data?.pages.flatMap((p) => p.items) ?? []).filter((c) => !c.archived && (mature.enabled || c.mode !== "mature"));
  if (items.length === 0) return null;

  return (
    <section aria-label="Continue chatting" className="space-y-2">
      <h2 className="text-lg font-semibold">Continue</h2>
      <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 md:mx-0 md:px-0">
        {items.map((c) => (
          <Link
            key={c.id}
            href={`/chats/${c.id}`}
            className="flex w-72 shrink-0 snap-start gap-3 rounded-2xl border border-line bg-surface p-3 transition-colors hover:bg-surface2"
          >
            <Avatar src={c.character?.image?.url} name={c.character?.name ?? "Chat"} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-medium">{c.character?.name ?? "Chat"}</span>
                {c.mode === "mature" && <Badge tone="mature">18+</Badge>}
              </div>
              <p className="line-clamp-2 text-xs text-muted">{c.last_message_preview ?? "No messages yet"}</p>
              <p className="mt-1 text-[11px] text-muted">
                {timeAgo(c.last_message_at ?? c.created_at)} · {c.message_count} messages
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
