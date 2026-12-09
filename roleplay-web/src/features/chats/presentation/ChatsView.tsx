"use client";

import Link from "next/link";
import { errorMessage } from "@/core/api/client";
import { Button, buttonClass } from "@/core/ui/button";
import { Avatar, Badge, EmptyState, ErrorNote, Skeleton } from "@/core/ui/misc";
import { timeAgo } from "@/core/utils/time";
import { useMatureMode } from "@/features/profile/presentation/useMatureMode";
import { useChats } from "./hooks";

export function ChatsView() {
  const mature = useMatureMode();
  const chats = useChats(30);
  const items = (chats.data?.pages.flatMap((p) => p.items) ?? []).filter((c) => !c.archived && (mature.enabled || c.mode !== "mature"));

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold">Chats</h1>

      {chats.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : chats.isError ? (
        <ErrorNote message={errorMessage(chats.error)} onRetry={() => chats.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No chats yet"
          hint="Pick a character and start a story."
          action={
            <Link href="/" className={buttonClass()}>
              Browse characters
            </Link>
          }
        />
      ) : (
        <ul className="space-y-2">
          {items.map((c) => (
            <li key={c.id}>
              <Link href={`/chats/${c.id}`} className="flex gap-3 rounded-2xl border border-line bg-surface p-3 transition-colors hover:bg-surface2">
                <Avatar src={c.character.image?.url} name={c.character.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-medium">{c.title ?? c.character.name}</span>
                    {c.pinned && <Badge>Pinned</Badge>}
                    {c.mode === "mature" && <Badge tone="mature">18+</Badge>}
                    <span className="ml-auto shrink-0 text-[11px] text-muted">{timeAgo(c.last_message_at ?? c.created_at)}</span>
                  </div>
                  <p className="line-clamp-1 text-sm text-muted">{c.last_message_preview ?? "No messages yet"}</p>
                  <p className="text-[11px] text-muted">as {c.persona.name}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {chats.hasNextPage && (
        <div className="flex justify-center">
          <Button variant="secondary" onClick={() => chats.fetchNextPage()} disabled={chats.isFetchingNextPage}>
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}
