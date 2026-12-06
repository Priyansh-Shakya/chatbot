import type { Metadata } from "next";
import { RequireAuth } from "@/core/auth/RequireAuth";
import { ProfileView } from "@/features/profile/presentation/ProfileView";

export const metadata: Metadata = { title: "Profile", robots: { index: false } };

export default function ProfilePage() {
  return (
    <RequireAuth>
      <ProfileView />
    </RequireAuth>
  );
}
