"use client";
import { useRef, useState } from "react";
import type { BlogImage } from "@/lib/blogTypes";
import { uploadImageWithId } from "@/lib/uploadImage";

export const inputClass =
  "w-full px-3 py-2 border border-stone-300 rounded bg-white text-sm outline-none focus:border-amber-600";
export const buttonClass =
  "px-3 py-1.5 text-xs font-bold uppercase rounded border border-stone-300 bg-white hover:bg-stone-100 disabled:opacity-40";

/** Upload or paste an image URL, with preview, removal and alt text. */
export default function ImageField({
  label,
  value,
  onChange,
  onError,
  folder = "dctimbers/blog",
}: {
  label: string;
  value: BlogImage;
  onChange: (image: BlogImage) => void;
  onError: (message: string) => void;
  folder?: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const { url, publicId } = await uploadImageWithId(file, "/api/admin/upload", { folder });
      onChange({ ...value, url, publicId });
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-bold uppercase font-mono">{label}</span>
      {value.url && (
        // eslint-disable-next-line @next/next/no-img-element -- pasted URLs can come from any host
        <img src={value.url} alt={value.alt} className="h-32 w-full max-w-xs object-cover rounded border border-stone-200" />
      )}
      <div className="flex gap-2">
        <input
          type="url"
          aria-label={`${label} URL`}
          placeholder="Paste an image URL"
          className={inputClass}
          value={value.url}
          onChange={(e) => onChange({ ...value, url: e.target.value, publicId: "" })}
        />
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={upload} />
        <button type="button" className={`${buttonClass} shrink-0`} disabled={uploading} onClick={() => fileRef.current?.click()}>
          {uploading ? "Uploading…" : "Upload"}
        </button>
        {value.url && (
          <button type="button" className={`${buttonClass} shrink-0 text-red-700`} onClick={() => onChange({ url: "", alt: "", publicId: "" })}>
            Remove
          </button>
        )}
      </div>
      {value.url && (
        <input
          aria-label={`${label} alt text`}
          placeholder="Alt text (describe the image)"
          className={inputClass}
          value={value.alt}
          onChange={(e) => onChange({ ...value, alt: e.target.value })}
        />
      )}
    </div>
  );
}
