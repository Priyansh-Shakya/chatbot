import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/core/auth/AuthProvider";
import { personasRepo } from "../data/personasRepository";
import type { PersonaInput } from "../domain/types";

export function usePersonas() {
  const { userId } = useAuth();
  return useQuery({ queryKey: ["personas", userId], queryFn: personasRepo.list, enabled: !!userId });
}

export function useSavePersona() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: PersonaInput }) =>
      id ? personasRepo.update(id, body) : personasRepo.create(body),
    // A new default demotes the old one on the server, so refetch the whole list.
    onSuccess: () => qc.invalidateQueries({ queryKey: ["personas"] }),
  });
}

export function useDeletePersona() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: personasRepo.remove,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["personas"] }),
  });
}
