"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Send, Square, X } from "lucide-react";
import { Avatar } from "@/core/ui/misc";
import { cn } from "@/core/utils/cn";
import type { UserLineInput } from "../../domain/turns";
import type { CastMember } from "./cast";

const MENTION = /(^|\s)@([^\s@]*)$/;

export function Composer({
  cast,
  personaName,
  busy,
  onSend,
  onStop,
}: {
  cast: CastMember[];
  personaName: string;
  busy: boolean;
  onSend: (lines: UserLineInput[]) => void;
  onStop: () => void;
}) {
  const multi = cast.length > 1; // "@" only exists in multi-member chats
  const [text, setText] = useState("");
  const [as, setAs] = useState<CastMember | null>(null);
  const [query, setQuery] = useState<string | null>(null); // null = menu closed
  const [active, setActive] = useState(0);
  const box = useRef<HTMLTextAreaElement>(null);

  const options = useMemo(
    () => (query === null ? [] : cast.filter((m) => m.name.toLowerCase().includes(query.toLowerCase()))),
    [cast, query],
  );

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  function onChange(value: string, caret: number) {
    setText(value);
    if (!multi) return;
    const m = value.slice(0, caret).match(MENTION);
    setQuery(m ? m[2] : null);
  }

  function pick(m: CastMember) {
    const el = box.current;
    const caret = el?.selectionStart ?? text.length;
    const before = text.slice(0, caret).replace(MENTION, "$1");
    setText(before + text.slice(caret));
    setAs(m);
    setQuery(null);
    requestAnimationFrame(() => el?.focus());
  }

  function submit() {
    const value = text.trim();
    if (!value || busy) return;
    onSend([
      {
        speaker: as ? { type: "member", member_id: as.id, name: as.name } : { type: "persona", name: personaName },
        text: value,
        visibility: "public",
      },
    ]);
    setText("");
    setAs(null); // each message starts as your persona again
    setQuery(null);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (query !== null && options.length) {
      if (e.key === "ArrowDown") return (e.preventDefault(), setActive((a) => (a + 1) % options.length));
      if (e.key === "ArrowUp") return (e.preventDefault(), setActive((a) => (a - 1 + options.length) % options.length));
      if (e.key === "Enter" || e.key === "Tab") return (e.preventDefault(), pick(options[active]));
    }
    if (e.key === "Escape" && query !== null) return setQuery(null);
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <div className="relative border-t border-line bg-canvas px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:px-6">
      <div className="mx-auto max-w-3xl">
        {query !== null && options.length > 0 && (
          <ul role="listbox" aria-label="Write as" className="absolute bottom-full left-3 right-3 mb-1 max-h-56 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-lg md:left-6 md:right-auto md:w-72">
            <li className="px-2 py-1 text-[11px] uppercase tracking-wide text-muted">Write as</li>
            {options.map((m, i) => (
              <li key={m.id} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onMouseDown={(e) => (e.preventDefault(), pick(m))}
                  onMouseEnter={() => setActive(i)}
                  className={cn("flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm", i === active && "bg-surface2")}
                >
                  <Avatar src={m.avatar?.url} name={m.name} size="sm" />
                  {m.name}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-end gap-2 rounded-2xl border border-line bg-surface px-3 py-2 focus-within:border-accent">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {as && (
              <span className="inline-flex w-fit items-center gap-1 rounded-full bg-surface2 py-0.5 pl-2.5 pr-1 text-xs text-accent">
                Writing as {as.name}
                <button type="button" aria-label="Stop writing as this character" onClick={() => setAs(null)} className="rounded-full p-0.5 hover:bg-line/60">
                  <X size={12} />
                </button>
              </span>
            )}
            <textarea
              ref={box}
              rows={1}
              value={text}
              onChange={(e) => onChange(e.target.value, e.target.selectionStart)}
              onKeyDown={onKeyDown}
              placeholder={multi ? "Message… type @ to write as a character" : "Message…"}
              className="max-h-40 w-full resize-none bg-transparent text-[15px] outline-none placeholder:text-muted"
            />
          </div>
          {busy ? (
            <button type="button" onClick={onStop} aria-label="Stop" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface2 hover:bg-line/60">
              <Square size={14} fill="currentColor" />
            </button>
          ) : (
            <button type="button" onClick={submit} disabled={!text.trim()} aria-label="Send" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent text-accentfg disabled:opacity-40">
              <Send size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
