"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "@/core/api/client";
import { chatsRepo } from "../data/chatsRepository";
import type { LiveLine, StreamEvent, Turn, UserLineInput } from "../domain/turns";

const byPosition = (a: Turn, b: Turn) => a.position - b.position;

function upsert(list: Turn[], turn: Turn): Turn[] {
  const i = list.findIndex((t) => t.id === turn.id);
  const next = i >= 0 ? list.map((t) => (t.id === turn.id ? turn : t)) : [...list, turn];
  return next.sort(byPosition);
}

/**
 * Everything the chat screen needs: loaded turns, the reply that is streaming in right now,
 * send / regenerate / swipe. Turns are local state (not React Query) because the stream mutates them live.
 */
export function useChatSession(chatId: string) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [olderCursor, setOlderCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState<{ turnId: string | null; lines: LiveLine[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    chatsRepo
      .turns(chatId, 40)
      .then((page) => {
        if (cancelled) return;
        setTurns([...page.items].sort(byPosition));
        setOlderCursor(page.next_cursor ?? null);
      })
      .catch((e) => !cancelled && setError(errorMessage(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
      abortRef.current?.abort();
    };
  }, [chatId]);

  const loadOlder = useCallback(async () => {
    if (!olderCursor) return;
    try {
      const page = await chatsRepo.turns(chatId, 40, olderCursor);
      setTurns((cur) => page.items.reduce(upsert, cur));
      setOlderCursor(page.next_cursor ?? null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [chatId, olderCursor]);

  const onEvent = useCallback((e: StreamEvent) => {
    switch (e.event) {
      case "user_turn.saved":
        setTurns((cur) => upsert(cur, e.data.turn));
        break;
      case "turn.started":
        setLive({ turnId: e.data.turn_id, lines: [] });
        break;
      case "line.started":
        setLive((cur) =>
          cur && { ...cur, lines: [...cur.lines, { id: e.data.message_id, speaker: e.data.speaker, visibility: e.data.visibility, text: "" }] },
        );
        break;
      case "line.delta":
        setLive((cur) =>
          cur && { ...cur, lines: cur.lines.map((l) => (l.id === e.data.message_id ? { ...l, text: l.text + e.data.text } : l)) },
        );
        break;
      case "line.completed":
        setLive((cur) =>
          cur && { ...cur, lines: cur.lines.map((l) => (l.id === e.data.message_id ? { ...l, text: e.data.text } : l)) },
        );
        break;
      case "turn.completed":
        setTurns((cur) => upsert(cur, e.data.turn));
        setLive(null);
        break;
      case "error":
        setError(e.data.message);
        setLive(null);
        break;
    }
  }, []);

  const run = useCallback(
    async (start: (signal: AbortSignal) => Promise<void>) => {
      if (busy) return;
      const ctl = new AbortController();
      abortRef.current = ctl;
      setBusy(true);
      setError(null);
      try {
        await start(ctl.signal);
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        setLive(null);
        setBusy(false);
      }
    },
    [busy],
  );

  const send = useCallback(
    (lines: UserLineInput[]) => run((signal) => chatsRepo.send(chatId, { lines, respond: true }, onEvent, signal)),
    [chatId, onEvent, run],
  );

  const regenerate = useCallback(
    (turn: Turn) => run((signal) => chatsRepo.regenerate(chatId, turn.id, onEvent, signal)),
    [chatId, onEvent, run],
  );

  /** Step to the previous (-1) or next (+1) variant of a turn. */
  const swipe = useCallback(
    async (turn: Turn, dir: -1 | 1) => {
      try {
        const { items } = await chatsRepo.variants(chatId, turn.id);
        const list = [...items].sort((a, b) => a.index - b.index);
        const at = list.findIndex((v) => v.id === turn.selected_variant.id);
        const target = list[at + dir];
        if (!target) return;
        const updated = await chatsRepo.selectVariant(chatId, turn.id, target.id);
        setTurns((cur) => upsert(cur, updated));
      } catch (e) {
        setError(errorMessage(e));
      }
    },
    [chatId],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  return { turns, live, busy, loading, error, clearError: () => setError(null), hasOlder: !!olderCursor, loadOlder, send, regenerate, swipe, stop };
}
