"use client";
import { useRef } from "react";

/** Shrink a photo to a 256px square JPEG data URL (stored in the DB, served from /api/photo). */
export async function compressPhoto(file: File, size = 256): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const s = Math.min(img.width, img.height);
    const c = document.createElement("canvas");
    c.width = c.height = size;
    c.getContext("2d")!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL("image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// capture="user" opens the front camera on phones (spec: live selfie, not gallery).
export function PhotoCapture({ value, onChange, label = "Take a selfie" }: { value: string | null; onChange: (v: string | null) => void; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="flex items-center justify-center gap-3">
      <button type="button" aria-label={value ? "Retake photo" : label} onClick={() => ref.current?.click()} className="shrink-0 rounded-xl">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="Your selfie" className="h-20 w-20 rounded-xl object-cover" />
        ) : (
          <span className="flex h-20 w-20 items-center justify-center rounded-xl border-2 border-dashed border-line text-3xl text-dim">📷</span>
        )}
      </button>
      <div className="flex flex-col gap-2">
        <button type="button" className="btn-ghost h-10 text-sm" onClick={() => ref.current?.click()}>{value ? "Retake" : label}</button>
        {value && <button type="button" className="text-xs text-muted underline" onClick={() => onChange(null)}>Remove</button>}
      </div>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        capture="user"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) onChange(await compressPhoto(f));
          e.target.value = "";
        }}
      />
    </div>
  );
}
