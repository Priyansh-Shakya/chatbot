import type { AssetRef } from "@/core/api/types";

/** Placeholder portrait as an inline SVG data URI, so mock mode needs no network and no image files. */
export function art(name: string, hue: number): string {
  const initial = name.trim().charAt(0).toUpperCase().replace(/[<>&]/g, "");
  const h2 = (hue + 50) % 360;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 70% 55%)"/>` +
    `<stop offset="1" stop-color="hsl(${h2} 65% 22%)"/></linearGradient></defs>` +
    `<rect width="600" height="800" fill="url(#g)"/><circle cx="300" cy="330" r="130" fill="rgba(255,255,255,.16)"/>` +
    `<text x="300" y="385" font-family="sans-serif" font-size="150" font-weight="700" text-anchor="middle" fill="rgba(255,255,255,.88)">${initial}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function asset(id: string, url: string): AssetRef {
  return { id, url, expires_at: "2099-01-01T00:00:00Z", moderation_status: "approved", mime_type: "image/svg+xml" };
}
