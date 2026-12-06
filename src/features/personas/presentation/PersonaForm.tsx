"use client";

import { useState, type FormEvent } from "react";
import { errorMessage } from "@/core/api/client";
import { Button } from "@/core/ui/button";
import { Field, Input, Textarea } from "@/core/ui/form";
import { ImageUpload, type UploadedImage } from "@/features/assets/presentation/ImageUpload";
import type { Persona } from "../domain/types";
import { useSavePersona } from "./hooks";

export function PersonaForm({ initial, onDone }: { initial?: Persona; onDone: () => void }) {
  const save = useSavePersona();
  const [name, setName] = useState(initial?.name ?? "");
  const [age, setAge] = useState(String(initial?.age ?? 18));
  const [behavior, setBehavior] = useState(initial?.behavior ?? "");
  const [appearance, setAppearance] = useState(initial?.appearance ?? "");
  const [isDefault, setIsDefault] = useState(initial?.is_default ?? false);
  const [avatar, setAvatar] = useState<UploadedImage | null>(
    initial?.avatar ? { id: initial.avatar.id, url: initial.avatar.url } : null,
  );
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const ageNum = Number(age);
    if (!name.trim()) return setError("Give your persona a name.");
    if (!Number.isInteger(ageNum) || ageNum < 18) return setError("Personas must be 18 or older.");
    try {
      await save.mutateAsync({
        id: initial?.id,
        body: {
          name: name.trim(),
          age: ageNum,
          behavior,
          appearance,
          avatar_asset_id: avatar?.id ?? null,
          is_default: isDefault,
        },
      });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <ImageUpload kind="avatar" label="Avatar" value={avatar} onChange={setAvatar} />
      <div className="grid grid-cols-[1fr_88px] gap-3">
        <Field label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
        </Field>
        <Field label="Age">
          <Input type="number" min={18} value={age} onChange={(e) => setAge(e.target.value)} required />
        </Field>
      </div>
      <Field label="Personality and behavior" hint="How you act and speak in stories.">
        <Textarea value={behavior} onChange={(e) => setBehavior(e.target.value)} maxLength={4000} />
      </Field>
      <Field label="Appearance" hint="Also used when scene images are generated.">
        <Textarea value={appearance} onChange={(e) => setAppearance(e.target.value)} maxLength={4000} />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
        Use as my default persona
      </label>
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
