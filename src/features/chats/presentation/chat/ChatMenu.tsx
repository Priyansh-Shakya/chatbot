"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Archive, Pin, Trash2, User } from "lucide-react";
import { Modal } from "@/core/ui/modal";
import { Switch } from "@/core/ui/switch";
import { Button } from "@/core/ui/button";
import { Input } from "@/core/ui/form";
import { cn } from "@/core/utils/cn";
import { DEFAULT_CHAT_SETTINGS, type Chat, type ChatUpdate, type ResponseLength } from "../../domain/types";

const LENGTHS: { value: ResponseLength; label: string; hint: string }[] = [
  { value: "short", label: "Short", hint: "A few lines per reply. Fast, snappy back-and-forth." },
  { value: "long", label: "Lengthy", hint: "Detailed, multi-paragraph replies with more description." },
  { value: "adaptive", label: "Adaptive", hint: "Matches the length and energy of what you write." },
];

export function ChatMenu({
  open,
  onClose,
  chat,
  onUpdate,
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  chat: Chat;
  onUpdate: (patch: ChatUpdate) => void;
  onDelete: () => void;
}) {
  const settings = chat.settings ?? DEFAULT_CHAT_SETTINGS;
  const [title, setTitle] = useState(chat.title ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(chat.title ?? "");
      setConfirmDelete(false);
    }
  }, [open, chat.title]);

  const saveTitle = () => {
    const next = title.trim();
    if (next && next !== (chat.title ?? "")) onUpdate({ title: next });
  };

  return (
    <Modal open={open} onClose={onClose} title="Chat settings">
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">Scene images</p>
            <p className="text-xs text-muted">Allow images of the scene in this chat.</p>
          </div>
          <Switch label="Scene images" checked={settings.images_enabled} onChange={(v) => onUpdate({ settings: { images_enabled: v } })} />
        </div>

        <div>
          <p className="mb-2 text-sm font-medium">Response length</p>
          <div className="space-y-2" role="radiogroup" aria-label="Response length">
            {LENGTHS.map((l) => {
              const on = settings.response_length === l.value;
              return (
                <button
                  key={l.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => onUpdate({ settings: { response_length: l.value } })}
                  className={cn("w-full rounded-xl border px-3 py-2 text-left", on ? "border-accent bg-surface2" : "border-line hover:bg-surface2")}
                >
                  <span className="text-sm font-medium">{l.label}</span>
                  <span className="block text-xs text-muted">{l.hint}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-1 text-sm font-medium">Chat name</p>
          <Input value={title} maxLength={120} placeholder={chat.character.name} onChange={(e) => setTitle(e.target.value)} onBlur={saveTitle} onKeyDown={(e) => e.key === "Enter" && saveTitle()} />
        </div>

        <div className="grid gap-1 border-t border-line pt-3">
          <Link href={`/characters/${chat.character.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-surface2">
            <User size={18} /> View character
          </Link>
          <button type="button" onClick={() => onUpdate({ pinned: !chat.pinned })} className="flex items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover:bg-surface2">
            <Pin size={18} /> {chat.pinned ? "Unpin chat" : "Pin chat"}
          </button>
          <button type="button" onClick={() => (onUpdate({ archived: true }), onClose())} className="flex items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover:bg-surface2">
            <Archive size={18} /> Archive chat
          </button>
          {confirmDelete ? (
            <div className="flex items-center gap-2 px-2 py-2">
              <span className="flex-1 text-sm text-danger">Delete this chat for good?</span>
              <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
              <Button size="sm" variant="danger" onClick={onDelete}>
                Delete
              </Button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="flex items-center gap-3 rounded-lg px-2 py-2 text-left text-sm text-danger hover:bg-surface2">
              <Trash2 size={18} /> Delete chat
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
