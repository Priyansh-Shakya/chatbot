"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "@/core/theme/ThemeProvider";
import { useProfile } from "./hooks";

/** After sign-in, adopt the theme saved on the account (once per user). Renders nothing. */
export function ProfileThemeSync() {
  const { data } = useProfile();
  const { theme, setTheme } = useTheme();
  const syncedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!data || syncedFor.current === data.id) return;
    syncedFor.current = data.id;
    if (data.theme && data.theme !== theme) setTheme(data.theme);
  }, [data, theme, setTheme]);

  return null;
}
