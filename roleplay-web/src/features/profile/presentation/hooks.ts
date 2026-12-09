import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/core/auth/AuthProvider";
import { profileRepo } from "../data/profileRepository";
import type { Profile } from "../domain/types";

export const profileKey = (userId: string | null) => ["profile", userId] as const;

export function useProfile() {
  const { userId } = useAuth();
  return useQuery({ queryKey: profileKey(userId), queryFn: profileRepo.get, enabled: !!userId });
}

export function useUsage() {
  const { userId } = useAuth();
  return useQuery({ queryKey: ["usage", userId], queryFn: profileRepo.usage, enabled: !!userId });
}

/** Optimistic: the UI (theme, mature switch) reacts instantly and rolls back on error. */
export function useUpdateProfile() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  const key = profileKey(userId);
  return useMutation({
    mutationFn: profileRepo.update,
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Profile>(key);
      if (prev) qc.setQueryData<Profile>(key, { ...prev, ...patch });
      return { prev };
    },
    onError: (_err, _patch, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev);
    },
    onSuccess: (data, patch) => {
      qc.setQueryData(key, data);
      // Changing mature mode changes what the server returns everywhere.
      if ("adult_mode_enabled" in patch) {
        qc.invalidateQueries({ queryKey: ["characters"] });
        qc.invalidateQueries({ queryKey: ["chats"] });
        qc.invalidateQueries({ queryKey: ["tags"] });
      }
    },
  });
}

export function useConfirmAge() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: profileRepo.confirmAdult,
    onSuccess: (data) => qc.setQueryData(profileKey(userId), data),
  });
}

export function useDeleteAccount() {
  return useMutation({ mutationFn: profileRepo.remove });
}
