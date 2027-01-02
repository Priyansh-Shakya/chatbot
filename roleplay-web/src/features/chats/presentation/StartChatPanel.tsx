"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { errorMessage } from "@/core/api/client";
import type { ContentRating } from "@/core/api/types";
import { useAuth } from "@/core/auth/AuthProvider";
import { Button, buttonClass } from "@/core/ui/button";
import { FieldGroup, Select } from "@/core/ui/form";
import { Avatar } from "@/core/ui/misc";
import type { CharacterDetail } from "@/features/characters/domain/types";
import { usePersonas } from "@/features/personas/presentation/hooks";
import { useMatureMode } from "@/features/profile/presentation/useMatureMode";
import { useChats, useCreateChat } from "./hooks";

/** Persona picker and chat actions for a character. */
export function StartChatPanel({ character }: { character: CharacterDetail }) {
  const router = useRouter();
  const pathname = usePathname();
  const { userId, loading } = useAuth();
  const mature = useMatureMode();
  const personas = usePersonas();
  const chats = useChats(100);
  const create = useCreateChat();
  const [personaId, setPersonaId] = useState("");
  const [chosenMode, setChosenMode] = useState<ContentRating>("general");
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);

  const lastChat = (chats.data?.pages.flatMap((page) => page.items) ?? [])
    .filter(
      (chat) =>
        (chat.character?.id ?? chat.character_id) === character.id &&
        !chat.archived &&
        (mature.enabled || chat.mode !== "mature"),
    )
    .sort(
      (a, b) =>
        Date.parse(b.last_message_at ?? b.created_at) -
        Date.parse(a.last_message_at ?? a.created_at),
    )[0];
  const searchingChats =
    chats.isPending || (!lastChat && !!chats.hasNextPage && !chats.isError);

  useEffect(() => {
    if (!creating) return;
    const activeElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    overlayRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      activeElement?.focus();
    };
  }, [creating]);

  useEffect(() => {
    if (
      userId &&
      !loading &&
      !chats.isPending &&
      !chats.isError &&
      !lastChat &&
      chats.hasNextPage &&
      !chats.isFetchingNextPage
    ) {
      void chats.fetchNextPage();
    }
  }, [
    userId,
    loading,
    chats.isPending,
    chats.isError,
    chats.hasNextPage,
    chats.isFetchingNextPage,
    chats.fetchNextPage,
    lastChat,
  ]);

  if (loading) return <Button disabled className="w-full">Create new chat</Button>;
  if (!userId) {
    return (
      <Link href={`/login?next=${encodeURIComponent(pathname)}`} className={buttonClass("primary", "md", "w-full")}>
        Sign in to chat
      </Link>
    );
  }

  const list = personas.data ?? [];
  const selected = list.find((p) => p.id === personaId) ?? list.find((p) => p.is_default) ?? list[0];
  const characterIsMature = character.content_rating === "mature";
  const blocked = characterIsMature && !mature.enabled;
  const mode: ContentRating = characterIsMature ? "mature" : chosenMode;

  function continueLastChat() {
    if (lastChat) router.push(`/chats/${lastChat.id}`);
  }

  async function start() {
    if (!selected || creating || create.isPending) return;
    setError(null);
    setCreating(true);
    console.debug("[StartChatPanel] Creating chat", {
      characterId: character.id,
      personaId: selected.id,
      mode,
    });
    try {
      const res = await create.mutateAsync({ character_id: character.id, persona_id: selected.id, mode });
      console.debug("[StartChatPanel] Chat creation response", {
        chatId: res.id,
        responseKeys: Object.keys(res),
      });
      if (!res.id) {
        throw new Error("The server created the chat but did not return its ID.");
      }
      router.push(`/chats/${res.id}`);
    } catch (e) {
      console.error("[StartChatPanel] Chat creation failed", e);
      setError(errorMessage(e));
      setCreating(false);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-surface p-4">
      {lastChat && (
        <Button
          variant="secondary"
          className="w-full"
          onClick={continueLastChat}
          disabled={blocked}
        >
          Continue last chat
        </Button>
      )}

      {searchingChats && <p className="text-sm text-muted">Checking for your last chat…</p>}
      {chats.isError && (
        <p role="alert" className="text-sm text-danger">
          Could not load previous chats: {errorMessage(chats.error)}
        </p>
      )}

      {personas.isSuccess && list.length === 0 ? (
        <div className="space-y-2 text-sm">
          <p>You need a persona (who you play as) before you can create a new chat.</p>
          <Link href="/me/personas" className={buttonClass("primary", "md", "w-full")}>
            Create a persona
          </Link>
        </div>
      ) : (
        <>
          <FieldGroup label="Play as">
            <div className="flex items-center gap-2">
              {selected && <Avatar src={selected.avatar?.url} name={selected.name} size="sm" />}
              <Select
                value={selected?.id ?? ""}
                onChange={(e) => setPersonaId(e.target.value)}
                disabled={personas.isPending}
              >
                {list.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>
          </FieldGroup>

          {!characterIsMature && mature.enabled && (
            <FieldGroup label="Chat mode">
              <Select value={chosenMode} onChange={(e) => setChosenMode(e.target.value as ContentRating)}>
                <option value="general">General</option>
                <option value="mature">Mature (18+)</option>
              </Select>
            </FieldGroup>
          )}

          {blocked && <p className="text-sm text-muted">This is a mature character. Turn on mature mode on the home page to chat.</p>}
          {error && <p className="text-sm text-danger">{error}</p>}

          <Button
            className="w-full"
            onClick={start}
            disabled={!selected || blocked || create.isPending || searchingChats || creating}
          >
            {creating || create.isPending ? "Creating…" : searchingChats ? "Checking chats…" : "Create new chat"}
          </Button>
        </>
      )}

      {creating &&
        createPortal(
          <div
            ref={overlayRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-chat-title"
            aria-describedby="create-chat-description"
            tabIndex={-1}
            onKeyDown={(event) => {
              if (event.key === "Tab" || event.key === "Escape") event.preventDefault();
            }}
            className="fixed inset-0 z-[100] grid place-items-center bg-canvas/80 p-4 backdrop-blur-lg"
          >
            <section className="relative w-full max-w-md overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-2xl sm:p-8">
              <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-accent/15 blur-3xl" />
              <div className="relative">
                <div className="flex items-center gap-4">
                  <Avatar src={character.image?.url} name={character.name} size="lg" className="ring-4 ring-accent/10" />
                  <div className="min-w-0">
                    <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                      <Sparkles size={14} /> New story
                    </p>
                    <h2 id="create-chat-title" className="text-xl font-semibold">
                      Setting the scene
                    </h2>
                    <p className="mt-1 truncate text-sm text-muted">{character.name} is waiting for you.</p>
                  </div>
                </div>

                <p id="create-chat-description" className="mt-6 text-sm leading-relaxed text-muted">
                  We’re preparing your conversation and opening message. Keep this page open for a moment.
                </p>
                <div aria-hidden className="mt-6 flex gap-2">
                  <span className="h-1.5 flex-1 animate-pulse rounded-full bg-accent" />
                  <span className="h-1.5 flex-1 animate-pulse rounded-full bg-accent/70 [animation-delay:150ms]" />
                  <span className="h-1.5 flex-1 animate-pulse rounded-full bg-accent/40 [animation-delay:300ms]" />
                </div>
              </div>
            </section>
          </div>,
          document.body,
        )}
    </div>
  );
}
