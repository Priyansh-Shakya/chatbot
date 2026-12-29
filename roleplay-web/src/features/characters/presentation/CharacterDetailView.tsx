"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { ApiError, errorMessage } from "@/core/api/client";
import { Badge, EmptyState, ErrorNote, Img, Skeleton } from "@/core/ui/misc";
import { StartChatPanel } from "@/features/chats/presentation/StartChatPanel";
import { cn } from "@/core/utils/cn";
import { buttonClass } from "@/core/ui/button";
import { isMature, type CharacterDetail } from "../domain/types";
import { useCharacter } from "./hooks";

export function CharacterDetailView({ id, initial }: { id: string; initial?: CharacterDetail | null }) {
  const query = useCharacter(id, initial);
  const [expandedImage, setExpandedImage] = useState<string | null>(null);

  if (query.isPending) return <Skeleton className="h-96 w-full" />;
  if (query.isError) {
    const hidden = query.error instanceof ApiError && (query.error.status === 403 || query.error.status === 404);
    return hidden ? (
      <EmptyState title="Character not available" hint="It may be private, mature (turn on mature mode), or removed." />
    ) : (
      <ErrorNote message={errorMessage(query.error)} onRetry={() => query.refetch()} />
    );
  }

  const c = query.data;
  const members = [...c.members].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
      {expandedImage && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => setExpandedImage(null)}
          onKeyDown={(e) => e.key === "Escape" && setExpandedImage(null)}
          className="fixed inset-0 z-50 grid cursor-pointer place-items-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <img
            src={expandedImage}
            alt="Expanded view"
            className="max-h-[90vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}

      <aside className="space-y-4">
        <div
          role="button"
          tabIndex={0}
          onClick={() => c.image?.url && setExpandedImage(c.image.url)}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && c.image?.url && setExpandedImage(c.image.url)}
          className={cn(
            "aspect-[3/4] overflow-hidden rounded-2xl border border-line bg-surface transition-transform",
            c.image?.url && "cursor-pointer hover:scale-[1.01]"
          )}
        >
          {c.image ? (
            <Img src={c.image.url} alt={c.name} className="h-full w-full object-cover" />
          ) : (
            <div className="grid h-full w-full place-items-center text-6xl font-bold text-muted">{c.name.charAt(0).toUpperCase()}</div>
          )}
        </div>
        <StartChatPanel character={c} />
      </aside>

      <div className="space-y-6">
        <header className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-bold">{c.name}</h1>
            {isMature(c) && <Badge tone="mature">18+</Badge>}
            {c.visibility !== "public" && <Badge>{c.visibility}</Badge>}
          </div>
          <p className="text-muted">{c.tagline}</p>
          <p className="text-sm text-muted">
            by {c.creator.name} · {c.chat_count} chats
          </p>
          {c.is_owner && (
            <Link href={`/characters/${c.id}/edit`} className={buttonClass("secondary", "sm")}>
              <Pencil size={14} /> Edit character
            </Link>
          )}
          {c.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {c.tags.map((t) => (
                <Badge key={t.slug}>{t.label}</Badge>
              ))}
            </div>
          )}
        </header>

        <section className="space-y-2">
          <h2 className="font-semibold">Scenario</h2>
          <p className="whitespace-pre-line text-sm leading-relaxed">{c.scenario}</p>
        </section>

        <section className="space-y-3">
          <h2 className="font-semibold">Cast</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {members.map((m) => (
              <li key={m.id} className="flex gap-3 rounded-2xl border border-line bg-surface p-3">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => m.avatar?.url && setExpandedImage(m.avatar.url)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && m.avatar?.url && setExpandedImage(m.avatar.url)}
                  className={cn(
                    "aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-xl border border-line bg-surface2 sm:w-28",
                    m.avatar?.url && "cursor-pointer transition-transform hover:scale-105"
                  )}
                  title={m.avatar?.url ? "Click to expand image" : undefined}
                >
                  {m.avatar?.url ? (
                    <Img src={m.avatar.url} alt={m.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="grid h-full w-full place-items-center font-semibold text-muted">
                      {m.name.trim().charAt(0).toUpperCase() || "?"}
                    </div>
                  )}
                </div>
                <div className="min-w-0 text-sm">
                  <div className="font-medium">
                    {m.name} <span className="font-normal text-muted">· {m.age}</span>
                  </div>
                  {m.appearance && <p className="line-clamp-3 text-muted">{m.appearance}</p>}
                  {c.is_owner && m.personality && <p className="mt-1 line-clamp-3">{m.personality}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
