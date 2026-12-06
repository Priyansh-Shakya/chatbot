import type { Metadata } from "next";
import { SettingsView } from "@/features/profile/presentation/SettingsView";

export const metadata: Metadata = { title: "Settings", robots: { index: false } };

// Not behind RequireAuth: theme works for guests too. Account sections show only when signed in.
export default function SettingsPage() {
  return <SettingsView />;
}
