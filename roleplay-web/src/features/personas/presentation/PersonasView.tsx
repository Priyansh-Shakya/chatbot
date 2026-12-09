"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { errorMessage } from "@/core/api/client";
import { Avatar, Badge, EmptyState, ErrorNote, Skeleton } from "@/core/ui/misc";
import { Button } from "@/core/ui/button";
import { Modal } from "@/core/ui/modal";
import type { Persona } from "../domain/types";
import { PersonaForm } from "./PersonaForm";
import { useDeletePersona, usePersonas } from "./hooks";

export function PersonasView() {
  const personas = usePersonas();
  const remove = useDeletePersona();
  // undefined = closed, null = creating, Persona = editing
  const [editing, setEditing] = useState<Persona | null | undefined>(undefined);

  const newButton = (
    <Button onClick={() => setEditing(null)}>
      <Plus size={16} /> New persona
    </Button>
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">My personas</h1>
          <p className="text-sm text-muted">Who you play as in a chat. Pick one when you start a story.</p>
        </div>
        {newButton}
      </div>

      {personas.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : personas.isError ? (
        <ErrorNote message={errorMessage(personas.error)} onRetry={() => personas.refetch()} />
      ) : personas.data.length === 0 ? (
        <EmptyState title="No personas yet" hint="Create one to start chatting." action={newButton} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {personas.data.map((p) => (
            <article key={p.id} className="flex gap-3 rounded-2xl border border-line bg-surface p-4">
              <Avatar src={p.avatar?.url} name={p.name} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h2 className="truncate font-semibold">{p.name}</h2>
                  {p.is_default && <Badge tone="accent">Default</Badge>}
                </div>
                <p className="text-xs text-muted">{p.age} years old</p>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{p.behavior || p.appearance || "No description yet."}</p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setEditing(p)}>
                    <Pencil size={14} /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={remove.isPending}
                    onClick={() => window.confirm(`Delete ${p.name}? Existing chats keep working.`) && remove.mutate(p.id)}
                  >
                    <Trash2 size={14} /> Delete
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={editing !== undefined} onClose={() => setEditing(undefined)} title={editing ? "Edit persona" : "New persona"}>
        {editing !== undefined && <PersonaForm key={editing?.id ?? "new"} initial={editing ?? undefined} onDone={() => setEditing(undefined)} />}
      </Modal>
    </div>
  );
}
