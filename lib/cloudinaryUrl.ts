/**
 * Insert Cloudinary delivery transformations (f_auto = best format, q_auto = best quality/size)
 * so visitors get small WebP/AVIF files instead of the full-size original.
 * Non-Cloudinary URLs are returned unchanged.
 */
export function cloudinaryOptimize(src: string, width?: number, quality: number | "auto" = "auto"): string {
  if (!src || !src.includes("res.cloudinary.com") || !src.includes("/image/upload/")) return src;
  const parts = ["f_auto", quality === "auto" ? "q_auto" : `q_${quality}`, "c_limit"];
  if (width) parts.push(`w_${width}`);
  // Skip if a transformation has already been applied
  if (/\/image\/upload\/(f_|q_|w_|c_)/.test(src)) return src;
  return src.replace("/image/upload/", `/image/upload/${parts.join(",")}/`);
}
