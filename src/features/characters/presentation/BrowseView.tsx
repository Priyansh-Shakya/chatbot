"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { errorMessage } from "@/core/api/client";
import type { Page } from "@/core/api/types";
import { Button } from "@/core/ui/button";
import { Select } from "@/core/ui/form";
import { Chip, EmptyState, ErrorNote, Skeleton } from "@/core/ui/misc";
import { useDebounced } from "@/core/utils/useDebounced";
import { ContinueRow } from "@/features/chats/presentation/ContinueRow";
import { MatureSwitch } from "@/features/profile/presentation/MatureSwitch";
import { useMatureMode } from "@/features/profile/presentation/useMatureMode";
import type { CharacterSummary, SortMode } from "../domain/types";
import { CharacterCard } from "./CharacterCard";
import { useBrowse, useTags } from "./hooks";

const SORTS: { id: SortMode; label: string }[] = [
  { id: "trending", label: "Trending" },
  { id: "popular", label: "Most popular" },
  { id: "new", label: "Newest" },
];

export function BrowseView({ initial }: { initial?: Page<CharacterSummary> }) {
  const [q, setQ] = useState("");
  const debouncedQ = useDebounced(q, 350);
  const [tags, setTags] = useState<string[]>([]);
  const [sort, setSort] = useState<SortMode>("trending");

  const mature = useMatureMode();
  const tagList = useTags();
  const query = useBrowse({ q: debouncedQ.trim(), tags, sort }, initial);

  // Filtering here (not only on the server) makes the switch hide mature cards instantly.
  const items = useMemo(
    () => (query.data?.pages.flatMap((p) => p.items) ?? []).filter((c) => mature.enabled || c.content_rating !== "mature"),
    [query.data, mature.enabled],
  );

  const toggleTag = (slug: string) => setTags((t) => (t.includes(slug) ? t.filter((x) => x !== slug) : [...t, slug]));

  return (
    <div className="space-y-6">
      <ContinueRow />

      <section className="space-y-4">
        <h1 className="text-2xl font-bold">Discover characters</h1>

        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search characters, tags, creators"
              aria-label="Search characters"
              maxLength={100}
              className="h-10 w-full rounded-xl border border-line bg-surface2 pl-9 pr-3 text-sm placeholder:text-muted focus:outline-2 focus:outline-accent"
            />
          </div>
          <div className="flex items-center justify-between gap-3 md:justify-end">
            <Select value={sort} onChange={(e) => setSort(e.target.value as SortMode)} aria-label="Sort" className="w-auto">
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </Select>
            <MatureSwitch />
          </div>
        </div>

        {tagList.data && tagList.data.length > 0 && (
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
            {tagList.data.map((t) => (
              <Chip key={t.slug} active={tags.includes(t.slug)} onClick={() => toggleTag(t.slug)}>
                {t.label}
              </Chip>
            ))}
          </div>
        )}

        {query.isPending ? (
          <Grid>
            {Array.from({ length: 10 }, (_, i) => (
              <Skeleton key={i} className="aspect-[3/4]" />
            ))}
          </Grid>
        ) : query.isError ? (
          <ErrorNote message={errorMessage(query.error)} onRetry={() => query.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState title="No characters found" hint="Try a different search or clear the tag filters." />
        ) : (
          <Grid>
            {items.map((c) => (
              <CharacterCard key={c.id} character={c} />
            ))}
          </Grid>
        )}

        {query.hasNextPage && (
          <div className="flex justify-center">
            <Button variant="secondary" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
              {query.isFetchingNextPage ? "Loading…" : "Load more"}
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">{children}</div>;
}
