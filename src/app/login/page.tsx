import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginView } from "@/features/auth/presentation/LoginView";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function LoginPage() {
  // useSearchParams needs a Suspense boundary during static rendering.
  return (
    <Suspense>
      <LoginView />
    </Suspense>
  );
}
