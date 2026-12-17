import { cloudinaryOptimize } from "./cloudinaryUrl";

// Custom next/image loader: Cloudinary images are resized + format/quality-optimised by
// Cloudinary's CDN (f_auto,q_auto); local images are served as-is.
export default function cloudinaryLoader({
  src,
  width,
  quality,
}: {
  src: string;
  width: number;
  quality?: number;
}) {
  if (!src.includes("res.cloudinary.com")) return src;
  return cloudinaryOptimize(src, width, quality ?? "auto");
}
