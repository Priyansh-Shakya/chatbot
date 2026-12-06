"use client";

import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { errorMessage } from "@/core/api/client";
import type { AssetKind } from "@/core/api/types";
import { Img } from "@/core/ui/misc";
import { Button } from "@/core/ui/button";
import { cn } from "@/core/utils/cn";
import { assetsRepo } from "../data/assetsRepository";

export interface UploadedImage {
  id: string;
  url: string;
}

const ALLOWED = ["image/png", "image/jpeg", "image/webp"];
const MAX_BYTES = 10 * 1024 * 1024;

export function ImageUpload({
  kind,
  value,
  onChange,
  shape = "square",
  label = "Image",
}: {
  kind: AssetKind;
  value: UploadedImage | null;
  onChange: (next: UploadedImage | null) => void;
  shape?: "square" | "portrait";
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick(file?: File) {
    if (!file) return;
    setError(null);
    if (!ALLOWED.includes(file.type)) {
      setError("Use a PNG, JPEG or WebP image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Image must be under 10 MB.");
      return;
    }
    setBusy(true);
    try {
      const asset = await assetsRepo.uploadImage(file, kind);
      onChange({ id: asset.id, url: asset.url });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="text-sm font-medium">{label}</div>
      <div className="flex items-end gap-3">
        <div
          className={cn(
            "grid shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-line bg-surface2 text-muted",
            shape === "portrait" ? "aspect-[3/4] w-24" : "h-20 w-20",
          )}
        >
          {value ? <Img src={value.url} alt={label} className="h-full w-full object-cover" /> : <ImagePlus size={22} />}
        </div>
        <div className="flex flex-col gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => inputRef.current?.click()} disabled={busy}>
            {busy ? "Uploading…" : value ? "Replace" : "Upload"}
          </Button>
          {value && !busy && (
            <Button size="sm" variant="ghost" onClick={() => onChange(null)}>
              Remove
            </Button>
          )}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED.join(",")}
        hidden
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
