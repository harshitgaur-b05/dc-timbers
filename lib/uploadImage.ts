/**
 * Browser-side helper: downscale large images (so they stay under the host's
 * ~4.5 MB request limit), upload to the given admin endpoint, and return the URL.
 * Throws an Error with a readable message on any failure.
 */
async function downscale(file: File, maxDim = 2000, quality = 0.85): Promise<File> {
  if (file.type === "image/gif" || file.size < 1.5 * 1024 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export async function uploadImage(
  file: File,
  endpoint: string,
  extra: Record<string, string> = {}
): Promise<string> {
  return (await uploadImageWithId(file, endpoint, extra)).url;
}

export async function uploadImageWithId(
  file: File,
  endpoint: string,
  extra: Record<string, string> = {}
): Promise<{ url: string; publicId: string }> {
  const prepared = await downscale(file);
  const fd = new FormData();
  fd.append("image", prepared);
  for (const [k, v] of Object.entries(extra)) fd.append(k, v);

  const res = await fetch(endpoint, { method: "POST", body: fd });
  const text = await res.text();
  let data: any = null;
  try {
    data = JSON.parse(text);
  } catch {}

  if (!res.ok || !data?.url) {
    if (res.status === 401) throw new Error("Your admin session expired. Please log in again.");
    if (res.status === 413) throw new Error("Image is too large to upload. Try a smaller image.");
    throw new Error(data?.error || `Upload failed (HTTP ${res.status})`);
  }
  return { url: data.url as string, publicId: (data.publicId || data.public_id || "") as string };
}
