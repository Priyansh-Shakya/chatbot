import { api, ApiError } from "@/core/api/client";
import { env } from "@/core/config/env";
import type { AssetKind, AssetRef } from "@/core/api/types";

interface Reservation {
  asset_id: string;
  upload: { url: string; method: "PUT" | "POST"; headers?: Record<string, string>; expires_at: string };
}

export const assetsRepo = {
  /** reserve -> send bytes to the signed target -> complete (backend then runs moderation). */
  async uploadImage(file: File, kind: AssetKind): Promise<AssetRef> {
    if (env.useMock) {
      const { mockUploadImage } = await import("@/mock/upload");
      return mockUploadImage(file);
    }
    const reservation = await api<Reservation>("/assets", {
      method: "POST",
      body: { kind, mime_type: file.type, size_bytes: file.size },
    });
    const res = await fetch(reservation.upload.url, {
      method: reservation.upload.method,
      headers: reservation.upload.headers,
      body: file,
    });
    if (!res.ok) throw new ApiError(res.status, "upload_failed", "Image upload failed. Try again.");
    return api<AssetRef>(`/assets/${reservation.asset_id}/complete`, { method: "POST" });
  },
};
