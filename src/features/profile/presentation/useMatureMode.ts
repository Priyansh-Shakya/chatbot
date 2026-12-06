import { useAuth } from "@/core/auth/AuthProvider";
import { useConfirmAge, useProfile, useUpdateProfile } from "./hooks";

/**
 * Single source of truth for "is mature content visible right now".
 * Needs both flags: age confirmed AND adult mode on. Anonymous users are always off.
 */
export function useMatureMode() {
  const { userId } = useAuth();
  const profile = useProfile();
  const update = useUpdateProfile();
  const confirm = useConfirmAge();

  const ageConfirmed = !!profile.data?.age_confirmed_at;
  return {
    signedIn: !!userId,
    ageConfirmed,
    enabled: !!profile.data?.adult_mode_enabled && ageConfirmed,
    /** True while a signed-in user's profile (and so their mode) is still unknown. */
    resolving: !!userId && profile.isPending,
    busy: update.isPending || confirm.isPending,
    setEnabled: (next: boolean) => update.mutateAsync({ adult_mode_enabled: next }),
    confirmAge: () => confirm.mutateAsync(),
  };
}
