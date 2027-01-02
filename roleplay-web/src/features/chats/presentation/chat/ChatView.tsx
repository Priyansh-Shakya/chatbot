"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, MoreVertical } from "lucide-react";
import { ApiError, errorMessage } from "@/core/api/client";
import { Avatar, EmptyState, ErrorNote, Spinner } from "@/core/ui/misc";
import { Button, buttonClass } from "@/core/ui/button";
import { useCharacter } from "@/features/characters/presentation/hooks";
import { useMatureMode } from "@/features/profile/presentation/useMatureMode";
import { useChat, useDeleteChat, useUpdateChat } from "../hooks";
import { useChatSession } from "../useChatSession";
import { ChatMenu } from "./ChatMenu";
import { Composer } from "./Composer";
import { MessageList } from "./MessageList";

export function ChatView({ chatId }: { chatId: string }) {
  const router = useRouter();
  const chatQ = useChat(chatId);
  const chat = chatQ.data;
  const character = useCharacter(chat?.character.id ?? "");
  const session = useChatSession(chatId);
  const update = useUpdateChat(chatId);
  const del = useDeleteChat(chatId);
  const mature = useMatureMode();
  const [menu, setMenu] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  useEffect(() => {
    if (chat) {
      console.debug("[ChatView] Chat details loaded", {
        chatId: chat.id,
        hasCharacter: !!chat.character,
        hasPersona: !!chat.persona,
      });
    }
  }, [chat]);

  if (chatQ.isPending) {
    return (
      <div className="grid h-dvh place-items-center">
        <Spinner />
      </div>
    );
  }
  if (chatQ.isError || !chat) {
    const err = chatQ.error;
    const blocked = err instanceof ApiError && err.code === "mature_mode_disabled";
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        {blocked ? (
          <EmptyState
            title="This chat is mature"
            hint="Turn on mature mode to open it."
            action={
              mature.ageConfirmed ? (
                <Button onClick={() => mature.setEnabled(true).then(() => chatQ.refetch())}>Turn on mature mode</Button>
              ) : (
                <Link href="/settings" className={buttonClass("primary")}>
                  Open settings
                </Link>
              )
            }
          />
        ) : (
          <ErrorNote message={errorMessage(err)} onRetry={() => chatQ.refetch()} />
        )}
      </div>
    );
  }

  const persona = chat.persona ?? { id: "", name: "Persona unavailable", avatar: null };
  const cast = character.data?.members ?? [];
  const multi = cast.length > 1;

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-canvas px-2 md:px-4">
        <Link href="/chats" aria-label="Back to chats" className="grid h-9 w-9 place-items-center rounded-full hover:bg-surface2">
          <ArrowLeft size={20} />
        </Link>
        <Avatar src={chat.character.image?.url} name={chat.character.name} size="sm" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-semibold">{chat.character.name}</h1>
          <p className="truncate text-xs text-muted">
            {multi ? `${cast.length} characters · ` : ""}as {persona.name}
            {chat.mode === "mature" ? " · mature" : ""}
          </p>
        </div>
        <button
          type="button"
          aria-label="Chat settings"
          onClick={() => {
            setUpdateError(null);
            setMenu(true);
          }}
          className="grid h-9 w-9 place-items-center rounded-full hover:bg-surface2"
        >
          <MoreVertical size={20} />
        </button>
      </header>

      {session.loading ? (
        <div className="grid flex-1 place-items-center">
          <Spinner />
        </div>
      ) : (
        <MessageList
          turns={session.turns}
          live={session.live}
          busy={session.busy}
          hasOlder={session.hasOlder}
          onLoadOlder={session.loadOlder}
          onRegenerate={session.regenerate}
          onSwipe={session.swipe}
          ctx={{
            cast,
            multi,
            persona,
            characterName: chat.character.name,
            characterImage: chat.character.image,
            scenario: character.data?.scenario,
          }}
        />
      )}

      {session.error && (
        <div className="px-3 md:px-6">
          <div className="mx-auto max-w-3xl">
            <ErrorNote message={session.error} onRetry={session.clearError} />
          </div>
        </div>
      )}

      <Composer cast={cast} personaName={persona.name} busy={session.busy} onSend={session.send} onStop={session.stop} />

      <ChatMenu
        open={menu}
        onClose={() => setMenu(false)}
        chat={chat}
        updateError={updateError}
        updatePending={update.isPending}
        onUpdate={(patch) => {
          setUpdateError(null);
          console.debug("[ChatView] Updating chat", { chatId, patch });
          update.mutate(patch, {
            onSuccess: () => patch.archived && router.push("/chats"),
            onError: (error) => {
              const details = error instanceof ApiError
                ? { status: error.status, code: error.code, message: error.message, details: error.details }
                : { message: error instanceof Error ? error.message : String(error) };
              setUpdateError(errorMessage(error));
              console.error("[ChatView] Failed to update chat", { chatId, patch, ...details });
            },
          });
        }}
        onDelete={() => del.mutate(undefined, { onSuccess: () => router.push("/chats") })}
      />
    </div>
  );
}
