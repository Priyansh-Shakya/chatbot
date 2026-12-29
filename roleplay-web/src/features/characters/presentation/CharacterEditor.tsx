"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { errorMessage } from "@/core/api/client";
import type { ContentRating } from "@/core/api/types";
import { Button, buttonClass } from "@/core/ui/button";
import { Field, FieldGroup, Input, Select, Textarea } from "@/core/ui/form";
import { Chip } from "@/core/ui/misc";
import { ImageUpload, type UploadedImage } from "@/features/assets/presentation/ImageUpload";
import { useMatureMode } from "@/features/profile/presentation/useMatureMode";
import { useCharacter, useCharacterMembers, useCreateCharacter, useTags, useUpdateCharacter } from "./hooks";
import type { CharacterCreate, CharacterDetail, MemberInput, Visibility } from "../domain/types";

interface MemberDraft {
  id?: string;
  key: number;
  name: string;
  age: string;
  appearance: string;
  personality: string;
  behavior: string;
  present_at_start: boolean;
  avatar: UploadedImage | null;
}

interface FormState {
  name: string;
  tagline: string;
  scenario: string;
  greeting: string;
  example_dialogue: string;
  content_rating: ContentRating;
  visibility: Visibility;
  tags: string[];
  image: UploadedImage | null;
  members: MemberDraft[];
}

const MAX_MEMBERS = 12;
let memberCounter = 0;
const newMember = (): MemberDraft => ({
  key: ++memberCounter,
  name: "",
  age: "18",
  appearance: "",
  personality: "",
  behavior: "",
  present_at_start: true,
  avatar: null,
});

function validate(f: FormState): string | null {
  if (!f.name.trim()) return "Give the character a name.";
  if (!f.tagline.trim()) return "Add a one-line tagline.";
  if (!f.scenario.trim()) return "Describe the scenario.";
  if (!f.greeting.trim()) return "Write the opening message.";
  if (f.members.length === 0) return "Add at least one cast member.";
  for (const [i, m] of f.members.entries()) {
    if (!m.name.trim()) return `Cast member ${i + 1} needs a name.`;
    const age = Number(m.age);
    if (!Number.isInteger(age) || age < 0) return `${m.name || `Cast member ${i + 1}`} must have a valid age.`;
  }
  return null;
}

export function CharacterEditor({ characterId }: { characterId?: string }) {
  const router = useRouter();
  const mature = useMatureMode();
  const tagList = useTags();
  const create = useCreateCharacter();
  const update = useUpdateCharacter();
  const existing = useCharacter(characterId ?? "");
  const membersApi = useCharacterMembers(characterId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState<FormState>(() => ({
    name: "",
    tagline: "",
    scenario: "",
    greeting: "",
    example_dialogue: "",
    content_rating: "general",
    visibility: "private",
    tags: [],
    image: null,
    members: [newMember()],
  }));

  useEffect(() => {
    if (!characterId || !existing.data) return;
    const c = existing.data as CharacterDetail;
    if (!c.is_owner) return;
    setF({
      name: c.name,
      tagline: c.tagline,
      scenario: c.scenario,
      greeting: c.greeting,
      example_dialogue: c.example_dialogue ?? "",
      content_rating: c.content_rating,
      visibility: c.visibility,
      tags: c.tags.map((tag) => tag.slug),
      image: c.image ? { id: c.image.id, url: c.image.url } : null,
      members: [...c.members].sort((a, b) => a.sort_order - b.sort_order).map((m) => ({
        id: m.id,
        key: ++memberCounter,
        name: m.name,
        age: String(m.age),
        appearance: m.appearance ?? "",
        personality: m.personality ?? "",
        behavior: m.behavior ?? "",
        present_at_start: m.present_at_start,
        avatar: m.avatar ? { id: m.avatar.id, url: m.avatar.url } : null,
      })),
    });
  }, [characterId, existing.data]);

  if (characterId && existing.isPending) {
    return <div className="mx-auto max-w-3xl px-4 py-8 text-sm text-muted">Loading character…</div>;
  }
  if (characterId && existing.isError) {
    return <div className="mx-auto max-w-3xl px-4 py-8 text-sm text-danger">{errorMessage(existing.error)}</div>;
  }
  if (characterId && existing.data && !existing.data.is_owner) {
    return <div className="mx-auto max-w-3xl px-4 py-8">Only the character creator can edit this character.</div>;
  }

  const set = (patch: Partial<FormState>) => setF((s) => ({ ...s, ...patch }));
  const setMember = (i: number, patch: Partial<MemberDraft>) =>
    setF((s) => ({ ...s, members: s.members.map((m, idx) => (idx === i ? { ...m, ...patch } : m)) }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const problem = validate(f);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    const body: CharacterCreate = {
      name: f.name.trim(),
      tagline: f.tagline.trim(),
      scenario: f.scenario,
      greeting: f.greeting,
      example_dialogue: f.example_dialogue || undefined,
      image_asset_id: f.image?.id ?? null,
      content_rating: f.content_rating,
      visibility: f.visibility,
      tag_slugs: f.tags,
      members: f.members.map((m, i): MemberInput => ({
        name: m.name.trim(),
        age: Number(m.age),
        appearance: m.appearance,
        personality: m.personality,
        behavior: m.behavior,
        avatar_asset_id: m.avatar?.id ?? null,
        sort_order: i,
        present_at_start: m.present_at_start,
      })),
    };
    try {
      if (characterId) {
        if (!existing.data?.is_owner) throw new Error("Only the character creator can edit this character.");
        await update.mutateAsync({
          id: characterId,
          body: {
            name: body.name,
            tagline: body.tagline,
            scenario: body.scenario,
            greeting: body.greeting,
            example_dialogue: body.example_dialogue,
            image_asset_id: body.image_asset_id,
            content_rating: body.content_rating,
            visibility: body.visibility,
            tag_slugs: body.tag_slugs,
          },
        });

        const originalIds = new Set((existing.data.members ?? []).map((member) => member.id));
        const currentIds = new Set(f.members.filter((member) => member.id).map((member) => member.id));
        for (const memberId of originalIds) {
          if (!currentIds.has(memberId)) await membersApi.remove.mutateAsync(memberId);
        }
        for (const [i, member] of f.members.entries()) {
          const memberBody: MemberInput = {
            name: member.name.trim(),
            age: Number(member.age),
            appearance: member.appearance,
            personality: member.personality,
            behavior: member.behavior,
            avatar_asset_id: member.avatar?.id ?? null,
            sort_order: i,
            present_at_start: member.present_at_start,
          };
          if (member.id) await membersApi.update.mutateAsync({ memberId: member.id, body: memberBody });
          else await membersApi.add.mutateAsync(memberBody);
        }
        router.push(`/characters/${characterId}`);
      } else {
        const created = await create.mutateAsync(body);
        router.push(`/characters/${created.id}`);
      }
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <div>
        <h1 className="text-2xl font-bold">{characterId ? "Edit character" : "Create a character"}</h1>
      </div>

      <section className="space-y-4 rounded-2xl border border-line bg-surface p-5">
        <h2 className="font-semibold">Basics</h2>
        <ImageUpload kind="character_image" shape="portrait" label="Card image" value={f.image} onChange={(image) => set({ image })} />
        <Field label="Name">
          <Input value={f.name} onChange={(e) => set({ name: e.target.value })} maxLength={80} required />
        </Field>
        <Field label="Tagline" hint="One line shown on the card.">
          <Input value={f.tagline} onChange={(e) => set({ tagline: e.target.value })} maxLength={200} required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Content rating" hint={mature.enabled ? undefined : "Turn on mature mode on the home page to publish mature characters."}>
            <Select value={f.content_rating} onChange={(e) => set({ content_rating: e.target.value as ContentRating })}>
              <option value="general">General</option>
              <option value="mature" disabled={!mature.enabled}>
                Mature (18+)
              </option>
            </Select>
          </Field>
          <Field label="Visibility" hint="Private: only you. Unlisted: anyone with the link.">
            <Select value={f.visibility} onChange={(e) => set({ visibility: e.target.value as Visibility })}>
              <option value="private">Private</option>
              <option value="unlisted">Unlisted</option>
              <option value="public">Public</option>
            </Select>
          </Field>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-line bg-surface p-5">
        <h2 className="font-semibold">Story</h2>
        <Field label="Scenario" hint="The setup shared by everyone in the cast.">
          <Textarea rows={5} value={f.scenario} onChange={(e) => set({ scenario: e.target.value })} maxLength={8000} required />
        </Field>
        <Field label="Opening message" hint="The first thing the character says in a new chat.">
          <Textarea rows={4} value={f.greeting} onChange={(e) => set({ greeting: e.target.value })} maxLength={4000} required />
        </Field>
        <Field label="Example dialogue (optional)" hint="A few lines in the voice you want. Models copy examples well.">
          <Textarea rows={5} value={f.example_dialogue} onChange={(e) => set({ example_dialogue: e.target.value })} maxLength={8000} />
        </Field>
        {tagList.data && tagList.data.length > 0 && (
          <FieldGroup label="Tags" hint="Up to 12.">
            <div className="flex flex-wrap gap-2">
              {tagList.data.map((t) => (
                <Chip
                  key={t.slug}
                  active={f.tags.includes(t.slug)}
                  onClick={() =>
                    set({
                      tags: f.tags.includes(t.slug) ? f.tags.filter((x) => x !== t.slug) : f.tags.length < 12 ? [...f.tags, t.slug] : f.tags,
                    })
                  }
                >
                  {t.label}
                </Chip>
              ))}
            </div>
          </FieldGroup>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold">Cast</h2>
            <p className="text-sm text-muted">Each person gets their own personality and behavior, so details don't blur together.</p>
          </div>
          {f.members.length < MAX_MEMBERS && (
            <Button variant="secondary" size="sm" onClick={() => set({ members: [...f.members, newMember()] })}>
              <Plus size={14} /> Add member
            </Button>
          )}
        </div>

        {f.members.map((m, i) => (
          <div key={m.key} className="space-y-4 rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-medium">Member {i + 1}</h3>
              {f.members.length > 1 && (
                <Button variant="ghost" size="sm" onClick={() => set({ members: f.members.filter((_, idx) => idx !== i) })}>
                  <Trash2 size={14} /> Remove
                </Button>
              )}
            </div>
            {/* shape="portrait" makes the cast member image card bigger to show portrait fully */}
            <ImageUpload kind="avatar" shape="portrait" label="Avatar" value={m.avatar} onChange={(avatar) => setMember(i, { avatar })} />
            <div className="grid grid-cols-[1fr_88px] gap-3">
              <Field label="Name">
                <Input value={m.name} onChange={(e) => setMember(i, { name: e.target.value })} maxLength={60} required />
              </Field>
              <Field label="Age">
                <Input type="number" min={0} value={m.age} onChange={(e) => setMember(i, { age: e.target.value })} required />
              </Field>
            </div>
            <Field label="Appearance" hint="Also used to draw scene images.">
              <Textarea value={m.appearance} onChange={(e) => setMember(i, { appearance: e.target.value })} maxLength={4000} />
            </Field>
            <Field label="Personality">
              <Textarea value={m.personality} onChange={(e) => setMember(i, { personality: e.target.value })} maxLength={4000} />
            </Field>
            <Field label="Behavior" hint="How they speak and act.">
              <Textarea value={m.behavior} onChange={(e) => setMember(i, { behavior: e.target.value })} maxLength={4000} />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={m.present_at_start}
                onChange={(e) => setMember(i, { present_at_start: e.target.checked })}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              Present at the start of the story
            </label>
          </div>
        ))}
      </section>

      {error && <p className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm">{error}</p>}
      <div className="flex justify-end gap-2">
        <Link href="/me/characters" className={buttonClass("ghost")}>
          Cancel
        </Link>
        <Button type="submit" disabled={create.isPending || update.isPending}>
          {characterId ? (update.isPending ? "Saving…" : "Save changes") : create.isPending ? "Creating…" : "Create character"}
        </Button>
      </div>
    </form>
  );
}
