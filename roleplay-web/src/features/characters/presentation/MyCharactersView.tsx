"use client";

import Link from "next/link";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { errorMessage } from "@/core/api/client";
import { Button, buttonClass } from "@/core/ui/button";
import { Avatar, Badge, EmptyState, ErrorNote, Skeleton } from "@/core/ui/misc";
import { isMature } from "../domain/types";
import { useDeleteCharacter, useMyCharacters } from "./hooks";

export function MyCharactersView() {
  const query = useMyCharacters();
  const remove = useDeleteCharacter();
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];

  const createLink = (
    <Link href="/characters/new" className={buttonClass()}>
      <Plus size={16} /> Create character
    </Link>
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">My characters</h1>
        {createLink}
      </div>

      {query.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : query.isError ? (
        <ErrorNote message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title="You haven't created a character yet" hint="Start with a name, a scenario and a cast." action={createLink} />
      ) : (
        <ul className="space-y-3">
          {items.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
              <Avatar src={c.image?.url} name={c.name} />
              <Link href={`/characters/${c.id}`} className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate font-semibold">{c.name}</span>
                  <Badge>{c.visibility}</Badge>
                  {c.status !== "active" && <Badge tone="accent">{c.status.replace("_", " ")}</Badge>}
                  {isMature(c) && <Badge tone="mature">18+</Badge>}
                </div>
                <p className="line-clamp-1 text-sm text-muted">{c.tagline}</p>
              </Link>
              <div className="flex shrink-0 items-center gap-1">
                <Link href={`/characters/${c.id}/edit`} className={buttonClass("ghost", "sm")} aria-label={`Edit ${c.name}`}>
                  <Pencil size={16} />
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Delete ${c.name}`}
                  disabled={remove.isPending}
                  onClick={() => window.confirm(`Delete ${c.name}? Existing chats stay readable but can't continue.`) && remove.mutate(c.id)}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {query.hasNextPage && (
        <div className="flex justify-center">
          <Button variant="secondary" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}
