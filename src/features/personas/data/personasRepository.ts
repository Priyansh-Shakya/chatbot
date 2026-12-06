import { api } from "@/core/api/client";
import type { Persona, PersonaInput } from "../domain/types";

export const personasRepo = {
  list: async () => (await api<{ items: Persona[] }>("/personas")).items,
  create: (body: PersonaInput) => api<Persona>("/personas", { method: "POST", body }),
  update: (id: string, body: Partial<PersonaInput>) => api<Persona>(`/personas/${id}`, { method: "PATCH", body }),
  remove: (id: string) => api<void>(`/personas/${id}`, { method: "DELETE" }),
};
