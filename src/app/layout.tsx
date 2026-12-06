import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { env } from "@/core/config/env";
import { DEFAULT_THEME, themeBootScript } from "@/core/theme/themes";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: { default: `${env.siteName} · AI character chat`, template: `%s · ${env.siteName}` },
  description: "Chat with AI characters or create your own. Stories with memory, scenes and images.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme={DEFAULT_THEME} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="bg-canvas text-fg antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
