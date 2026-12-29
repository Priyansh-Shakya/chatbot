"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { errorMessage } from "@/core/api/client";
import type { ContentRating } from "@/core/api/types";
import { useAuth } from "@/core/auth/AuthProvider";
import { Button, buttonClass } from "@/core/ui/button";
import { FieldGroup, Select } from "@/core/ui/form";
import { Avatar } from "@/core/ui/misc";
import type { CharacterDetail } from "@/features/characters/domain/types";
import { usePersonas } from "@/features/personas/presentation/hooks";
import { useMatureMode } from "@/features/profile/presentation/useMatureMode";
import { useCreateChat } from "./hooks";

/** Persona picker + "Start chat" on the character page. Persona and character are fixed once the chat exists. */
export function StartChatPanel({ character }: { character: CharacterDetail }) {
  const router = useRouter();
  const pathname = usePathname();
  const { userId, loading } = useAuth();
  const mature = useMatureMode();
  const personas = usePersonas();
  const create = useCreateChat();
  const [personaId, setPersonaId] = useState("");
  const [chosenMode, setChosenMode] = useState<ContentRating>("general");
  const [error, setError] = useState<string | null>(null);

  if (loading) return <Button disabled className="w-full">Start chat</Button>;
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

  async function start() {
    if (!selected) return;
    setError(null);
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
    }
  }

  if (personas.isSuccess && list.length === 0) {
    return (
      <div className="space-y-2 rounded-2xl border border-line bg-surface p-4 text-sm">
        <p>You need a persona (who you play as) before you can chat.</p>
        <Link href="/me/personas" className={buttonClass("primary", "md", "w-full")}>
          Create a persona
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-surface p-4">
      <FieldGroup label="Play as">
        <div className="flex items-center gap-2">
          {selected && <Avatar src={selected.avatar?.url} name={selected.name} size="sm" />}
          <Select value={selected?.id ?? ""} onChange={(e) => setPersonaId(e.target.value)} disabled={personas.isPending}>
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

      <Button className="w-full" onClick={start} disabled={!selected || blocked || create.isPending}>
        {create.isPending ? "Starting…" : "Start chat"}
      </Button>
    </div>
  );
}
