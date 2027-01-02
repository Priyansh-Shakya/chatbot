"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, Sparkles } from "lucide-react";
import { Avatar } from "@/core/ui/misc";
import { cn } from "@/core/utils/cn";
import type { AssetRef } from "@/core/api/types";
import type { LiveLine, Speaker, Turn } from "../../domain/turns";
import type { CastMember } from "./cast";

/** *actions* in italics, the rest as normal text. */
function RichText({ text, mine }: { text: string; mine: boolean }) {
  const segments = text.split(/("[^"]*")/g);
  return (
    <>
      {segments.map((segment, segmentIndex) => {
        const quoted = segment.startsWith('"') && segment.endsWith('"') && segment.length >= 2;
        const parts = segment.split(/(\*[^*\n]+\*)/g);
        return (
          <span
            key={segmentIndex}
            className={quoted ? `quoted-dialogue${mine ? " quoted-dialogue-user" : ""}` : undefined}
          >
            {parts.map((part, partIndex) =>
              part.startsWith("*") && part.endsWith("*") && part.length > 2 ? (
                <em key={partIndex} className={mine ? "text-[#183657] opacity-100" : "text-muted"}>
                  {part.slice(1, -1)}
                </em>
              ) : (
                <span key={partIndex}>{part}</span>
              ),
            )}
          </span>
        );
      })}
    </>
  );
}

interface Ctx {
  cast: CastMember[];
  multi: boolean;
  persona: { name: string; avatar?: AssetRef | null };
  characterName: string;
  characterImage?: AssetRef | null;
  scenario?: string;
}

function who(s: Speaker, mine: boolean, c: Ctx) {
  if (mine && s.type === "persona") return { name: c.persona.name, avatar: c.persona.avatar?.url };
  const m = s.member_id ? c.cast.find((x) => x.id === s.member_id) : undefined;
  if (m) return { name: m.name, avatar: m.avatar?.url };
  if (s.type === "persona") return { name: c.persona.name, avatar: c.persona.avatar?.url };
  if (s.type === "member") return { name: s.name ?? c.characterName, avatar: c.characterImage?.url };
  return { name: s.name ?? "Narrator", avatar: undefined };
}

function Bubble({ mine, name, avatar, showName, children }: { mine: boolean; name: string; avatar?: string | null; showName: boolean; children: ReactNode }) {
  return (
    <div className={cn("flex items-end gap-2", mine && "flex-row-reverse")}>
      <Avatar src={avatar} name={name} size="sm" />
      <div className={cn("max-w-[80%] md:max-w-[70%]", mine && "text-right")}>
        {showName && <p className="mb-0.5 px-1 text-xs text-muted">{name}</p>}
        <div
          className={cn(
            "whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-left text-[15px] leading-relaxed",
            mine ? "rounded-br-md bg-accent text-accentfg" : "rounded-bl-md border border-line bg-surface",
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export function MessageList({
  turns,
  live,
  busy,
  hasOlder,
  onLoadOlder,
  ctx,
  onRegenerate,
  onSwipe,
}: {
  turns: Turn[];
  live: { turnId: string | null; lines: LiveLine[] } | null;
  busy: boolean;
  hasOlder: boolean;
  onLoadOlder: () => void;
  ctx: Ctx;
  onRegenerate: (t: Turn) => void;
  onSwipe: (t: Turn, dir: -1 | 1) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  useEffect(() => {
    if (stick.current) end.current?.scrollIntoView({ block: "end" });
  });

  const lastAi = [...turns].reverse().find((t) => t.selected_variant.messages.some((m) => m.author === "ai"));
  const replacing = live?.turnId && turns.some((t) => t.id === live.turnId) ? live.turnId : null;
  const showLiveAtEnd = live && !replacing;

  return (
    <div
      ref={scroller}
      onScroll={(e) => {
        const el = e.currentTarget;
        stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
      }}
      className="flex-1 overflow-y-auto px-3 py-4 md:px-6"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-3">
        {turns.length === 0 && !live && (
          <div className="grid min-h-[50vh] place-items-center py-8">
            <section className="w-full max-w-lg rounded-3xl border border-line bg-gradient-to-br from-surface to-surface2 p-6 text-center shadow-lg sm:p-9">
              <Avatar
                src={ctx.characterImage?.url}
                name={ctx.characterName}
                size="lg"
                className="mx-auto ring-4 ring-accent/10"
              />
              <p className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                <Sparkles size={14} /> A new story
              </p>
              <h2 className="mt-2 text-xl font-semibold">{ctx.characterName}</h2>
              {ctx.scenario && <p className="mt-3 text-sm leading-relaxed text-muted">{ctx.scenario}</p>}
              <p className="mt-6 text-sm font-medium">Send a message whenever you’re ready to begin.</p>
            </section>
          </div>
        )}

        {hasOlder && (
          <button type="button" onClick={onLoadOlder} className="mx-auto text-xs text-muted hover:text-fg">
            Load earlier messages
          </button>
        )}

        {turns.map((turn) => {
          const isLive = replacing === turn.id;
          const lines = isLive
            ? live!.lines.map((l) => ({ id: l.id, speaker: l.speaker, text: l.text, visibility: l.visibility, author: "ai" as const }))
            : turn.selected_variant.messages;
          return (
            <div key={turn.id} className="flex flex-col gap-2">
              {lines
                .filter((m) => m.visibility !== "hidden")
                .map((m) => {
                  const mine = m.author === "user";
                  const w = who(m.speaker, mine, ctx);
                  return (
                    <Bubble key={m.id} mine={mine} name={w.name} avatar={w.avatar} showName={ctx.multi || m.speaker.type === "member" && mine}>
                      {m.visibility === "whisper" && <span className="mb-0.5 block text-[11px] uppercase tracking-wide opacity-70">whisper</span>}
                      <RichText text={m.text} mine={mine} />
                      {isLive && !m.text && <span className="animate-pulse">…</span>}
                    </Bubble>
                  );
                })}
              {lastAi?.id === turn.id && !busy && (
                <div className="ml-10 flex items-center gap-1 text-muted">
                  {turn.variant_count > 1 && (
                    <>
                      <button type="button" aria-label="Previous reply" disabled={turn.selected_variant.index <= 1} onClick={() => onSwipe(turn, -1)} className="rounded p-1 hover:bg-surface2 disabled:opacity-30">
                        <ChevronLeft size={16} />
                      </button>
                      <span className="text-xs tabular-nums">
                        {turn.selected_variant.index}/{turn.variant_count}
                      </span>
                      <button type="button" aria-label="Next reply" disabled={turn.selected_variant.index >= turn.variant_count} onClick={() => onSwipe(turn, 1)} className="rounded p-1 hover:bg-surface2 disabled:opacity-30">
                        <ChevronRight size={16} />
                      </button>
                    </>
                  )}
                  <button type="button" aria-label="Regenerate reply" title="Regenerate" onClick={() => onRegenerate(turn)} className="rounded p-1 hover:bg-surface2">
                    <RefreshCw size={15} />
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {showLiveAtEnd &&
          live!.lines.map((l) => {
            const w = who(l.speaker, false, ctx);
            return (
              <Bubble key={l.id} mine={false} name={w.name} avatar={w.avatar} showName={ctx.multi}>
                <RichText text={l.text} mine={false} />
                {!l.text && <span className="animate-pulse">…</span>}
              </Bubble>
            );
          })}
        {busy && live && live.lines.length === 0 && !replacing && (
          <p className="ml-10 animate-pulse text-sm text-muted">{ctx.characterName} is typing…</p>
        )}
        <div ref={end} />
      </div>
    </div>
  );
}
