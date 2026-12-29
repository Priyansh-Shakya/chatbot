"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Trash2 } from "lucide-react";
import { errorMessage } from "@/core/api/client";
import { Button, buttonClass } from "@/core/ui/button";
import { Avatar, Badge, EmptyState, ErrorNote, Skeleton } from "@/core/ui/misc";
import { timeAgo } from "@/core/utils/time";
import { useMatureMode } from "@/features/profile/presentation/useMatureMode";
import { useChats, useDeleteChat } from "./hooks";
import type { Chat } from "../domain/types";

interface ChatGroup {
  characterId: string;
  character: Chat["character"] | null;
  chats: Chat[];
}

export function ChatsView() {
  const mature = useMatureMode();
  const chats = useChats(30);
  const groups = useMemo(() => {
    const grouped = new Map<string, ChatGroup>();
    const items = (chats.data?.pages.flatMap((page) => page.items) ?? []).filter(
      (chat) => !chat.archived && (mature.enabled || chat.mode !== "mature"),
    );

    for (const chat of items) {
      const characterId = chat.character?.id ?? chat.character_id;
      let group = grouped.get(characterId);
      if (!group) {
        group = { characterId, character: chat.character ?? null, chats: [] };
        grouped.set(characterId, group);
      }
      group.chats.push(chat);
    }

    return Array.from(grouped.values());
  }, [chats.data, mature.enabled]);

  useEffect(() => {
    if (!chats.data) return;
    console.debug("[ChatsView] Grouped chats by character", {
      characterCount: groups.length,
      chatCount: groups.reduce((count, group) => count + group.chats.length, 0),
    });
  }, [chats.data, groups]);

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
      ) : groups.length === 0 ? (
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
        <div className="space-y-3">
          {groups.map((group) => (
            <details key={group.characterId} className="group overflow-hidden rounded-2xl border border-line bg-surface">
              <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
                <Avatar
                  src={group.character?.image?.url}
                  name={group.character?.name ?? "Character"}
                  size="sm"
                />
                <span className="min-w-0 flex-1 truncate font-semibold">
                  {group.character?.name ?? "Unknown character"}
                </span>
                <Badge>{group.chats.length}</Badge>
                <ChevronDown size={18} className="shrink-0 text-muted transition-transform group-open:rotate-180" />
              </summary>

              <ul className="divide-y divide-line border-t border-line">
                {group.chats.map((chat) => (
                  <ChatListItem key={chat.id} chat={chat} characterName={group.character?.name ?? "Character"} />
                ))}
              </ul>
            </details>
          ))}
        </div>
      )}

      {chats.hasNextPage && (
        <div className="flex justify-center">
          <Button variant="secondary" onClick={() => chats.fetchNextPage()} disabled={chats.isFetchingNextPage}>
            {chats.isFetchingNextPage ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}
    </div>
  );
}

function ChatListItem({ chat, characterName }: { chat: Chat; characterName: string }) {
  const remove = useDeleteChat(chat.id);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const personaName = chat.persona?.name ?? "Persona unavailable";

  function deleteChat() {
    setDeleteError(null);
    console.debug("[ChatsView] Deleting chat", { chatId: chat.id });
    remove.mutate(undefined, {
      onSuccess: () => setConfirmingDelete(false),
      onError: (error) => {
        console.error("[ChatsView] Failed to delete chat", { chatId: chat.id, error });
        setDeleteError(errorMessage(error));
      },
    });
  }

  return (
    <li className="flex items-center gap-2 p-3 sm:gap-3">
      <Link
        href={`/chats/${chat.id}`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 transition-colors hover:bg-surface2"
      >
        <Avatar src={chat.character?.image?.url} name={chat.character?.name ?? characterName} />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate font-medium">{characterName}</span>
            {chat.pinned && <Badge>Pinned</Badge>}
            {chat.mode === "mature" && <Badge tone="mature">18+</Badge>}
          </div>
          <p className="line-clamp-2 text-sm text-muted">{chat.last_message_preview ?? "No messages yet"}</p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1">
              <Avatar src={chat.persona?.avatar?.url} name={personaName} size="sm" className="h-5 w-5 text-[9px]" />
              as {personaName}
            </span>
            <time dateTime={chat.created_at} title={new Date(chat.created_at).toLocaleString()}>
              Created {timeAgo(chat.created_at)}
            </time>
          </div>
        </div>
      </Link>

      {confirmingDelete ? (
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-xs text-muted">Delete this chat?</span>
          <div className="flex gap-1">
            <Button size="sm" variant="danger" disabled={remove.isPending} onClick={deleteChat}>
              {remove.isPending ? "Deleting…" : "Delete"}
            </Button>
            <Button size="sm" variant="ghost" disabled={remove.isPending} onClick={() => setConfirmingDelete(false)}>
              Cancel
            </Button>
          </div>
          {deleteError && <p role="alert" className="max-w-48 text-right text-xs text-danger">{deleteError}</p>}
        </div>
      ) : (
        <button
          type="button"
          aria-label={`Delete chat with ${characterName}`}
          title="Delete chat"
          className={buttonClass("ghost", "sm", "h-9 w-9 p-0 text-danger")}
          onClick={() => setConfirmingDelete(true)}
        >
          <Trash2 size={17} />
        </button>
      )}
    </li>
  );
}
