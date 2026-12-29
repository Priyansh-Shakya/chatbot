import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/core/auth/AuthProvider";
import type { Page } from "@/core/api/types";
import { useMatureMode } from "@/features/profile/presentation/useMatureMode";
import { charactersRepo } from "../data/charactersRepository";
import type { CharacterDetail, CharacterSummary, CharacterUpdate, MemberInput, SortMode } from "../domain/types";

export function useBrowse(params: { q: string; tags: string[]; sort: SortMode }, initial?: Page<CharacterSummary>) {
  const { userId, loading } = useAuth();
  const mature = useMatureMode();
  // Mature off => ask the server for general only. The view also filters, so toggling hides cards instantly.
  const rating = mature.enabled ? undefined : "general";
  // Server-rendered first page is only valid for the anonymous default view.
  const useInitial = !!initial && !userId && !params.q && params.tags.length === 0 && params.sort === "trending";

  return useInfiniteQuery({
    queryKey: ["characters", "browse", userId ?? "anon", rating ?? "all", params],
    enabled: !loading && !mature.resolving,
    queryFn: ({ pageParam }) => charactersRepo.browse({ ...params, rating, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    initialData: useInitial && initial ? { pages: [initial], pageParams: [undefined] } : undefined,
  });
}

export function useTags() {
  const { userId, loading } = useAuth();
  const mature = useMatureMode();
  return useQuery({
    queryKey: ["tags", userId ?? "anon", mature.enabled],
    queryFn: charactersRepo.tags,
    enabled: !loading && !mature.resolving,
    staleTime: 5 * 60_000,
  });
}

export function useMyCharacters() {
  const { userId } = useAuth();
  return useInfiniteQuery({
    queryKey: ["characters", "mine", userId],
    enabled: !!userId,
    queryFn: ({ pageParam }) => charactersRepo.mine(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
}

export function useCharacter(id: string, initial?: CharacterDetail | null) {
  const { userId, loading } = useAuth();
  return useQuery({
    queryKey: ["characters", "detail", userId ?? "anon", id],
    queryFn: () => charactersRepo.get(id),
    enabled: !loading && !!id,
    // Server-rendered copy is anonymous, so it must not stand in for the owner's view.
    initialData: !userId && initial ? initial : undefined,
  });
}

export function useCreateCharacter() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: charactersRepo.create,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["characters"] }),
  });
}

export function useUpdateCharacter() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: CharacterUpdate }) => charactersRepo.update(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["characters"] }),
  });
}

export function useCharacterMembers(characterId: string) {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["characters"] });
  return {
    add: useMutation({
      mutationFn: (body: MemberInput) => charactersRepo.addMember(characterId, body),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ memberId, body }: { memberId: string; body: Partial<MemberInput> }) =>
        charactersRepo.updateMember(characterId, memberId, body),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (memberId: string) => charactersRepo.removeMember(characterId, memberId),
      onSuccess: invalidate,
    }),
  };
}

export function useDeleteCharacter() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: charactersRepo.remove,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["characters"] }),
  });
}
