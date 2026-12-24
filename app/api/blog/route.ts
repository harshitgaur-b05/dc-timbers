import type { NextRequest } from "next/server";
import { byPriority, getPublished, toSummary } from "@/lib/blog";

export async function GET(request: NextRequest) {
  const category = request.nextUrl.searchParams.get("category");
  const posts = byPriority(await getPublished()).filter((p) => !category || p.category === category);
  return Response.json(posts.map(toSummary));
}
