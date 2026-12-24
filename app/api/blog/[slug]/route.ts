import { getPublishedBySlug } from "@/lib/blog";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPublishedBySlug(slug);
  return post ? Response.json(post) : Response.json({ error: "Not found" }, { status: 404 });
}
