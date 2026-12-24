import { NextRequest } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { uploadToCloudinary } from "@/lib/cloudinary";

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const formData = await req.formData();
  const file = formData.get("image") as File;
  const requested = String(formData.get("folder") || "");
  const folder = /^dctimbers\/[a-z0-9-]+$/.test(requested) ? requested : "dctimbers/general";

  if (!file || !file.name) {
    return Response.json({ error: "No file uploaded" }, { status: 400 });
  }

  const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"];
  if (!allowedTypes.includes(file.type)) {
    return Response.json({ error: "Only JPG, PNG, WEBP, GIF images are allowed" }, { status: 400 });
  }

  if (file.size > 10 * 1024 * 1024) {
    return Response.json({ error: "File too large. Maximum 10 MB." }, { status: 400 });
  }

  try {
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    // The declared MIME type is chosen by the client, so check the file's signature too.
    const hex = buffer.subarray(0, 12).toString("hex");
    const isImage =
      hex.startsWith("ffd8ff") || // JPEG
      hex.startsWith("89504e470d0a1a0a") || // PNG
      hex.startsWith("47494638") || // GIF
      (hex.startsWith("52494646") && hex.slice(16) === "57454250"); // WEBP
    if (!isImage) {
      return Response.json({ error: "That file is not a valid JPG, PNG, WEBP or GIF image" }, { status: 400 });
    }
    const { url, public_id } = await uploadToCloudinary(buffer, folder);
    return Response.json({ url, public_id, publicId: public_id });
  } catch (err: any) {
    console.error("[Cloudinary Upload Error]", err);
    return Response.json({ error: err?.message || "Upload failed" }, { status: 500 });
  }
}
