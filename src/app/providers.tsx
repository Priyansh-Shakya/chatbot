"use client";

import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ApiError } from "@/core/api/client";
import { AuthProvider } from "@/core/auth/AuthProvider";
import { ThemeProvider } from "@/core/theme/ThemeProvider";
import { AppShell } from "./AppShell";
import { ProfileThemeSync } from "@/features/profile/presentation/ProfileThemeSync";

/** Composition root: the only place that wires core and features together. */
export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            refetchOnWindowFocus: false,
            // Don't retry 4xx: they won't fix themselves.
            retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <ThemeProvider>
          <ProfileThemeSync />
          <AppShell>{children}</AppShell>
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
