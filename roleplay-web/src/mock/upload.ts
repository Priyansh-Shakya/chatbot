import type { AssetRef } from "@/core/api/types";
import { asset } from "./art";

/** id -> data URL for images "uploaded" in mock mode (memory only, gone on refresh). */
export const assets = new Map<string, string>();

export function mockUploadImage(file: File): Promise<AssetRef> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const id = `up-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const url = String(reader.result);
      assets.set(id, url);
      resolve({ ...asset(id, url), mime_type: file.type });
    };
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });
}
