import { connectDB } from "@/lib/mongodb";
import BlogPost from "@/models/BlogPost";
import { getAdminSession } from "@/lib/auth";
import { BlogInputError, cleanInput, duplicateSlugMessage, revalidateBlog, toBlog } from "@/lib/blog";
import { slugify } from "@/lib/blogTypes";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  await connectDB();
  const docs = await BlogPost.find({}).sort({ createdAt: -1 }).lean();
  return Response.json(docs.map(toBlog));
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  await connectDB();
  let slug = "";
  try {
    const data = cleanInput(await request.json().catch(() => null));
    if (!data.title) throw new BlogInputError("Title is required");
    if (!data.category) throw new BlogInputError("Category is required");

    slug = data.slug || slugify(data.title);
    if (!slug) throw new BlogInputError("Enter a slug using letters or numbers");
    if (await BlogPost.exists({ slug })) throw new BlogInputError(duplicateSlugMessage(slug));

    const doc = await BlogPost.create({
      ...data,
      slug,
      publishDate: data.isActive ? new Date() : null,
    });
    revalidateBlog(slug);
    return Response.json(toBlog(doc.toObject()), { status: 201 });
  } catch (err) {
    if (err instanceof BlogInputError) return Response.json({ error: err.message }, { status: 400 });
    if ((err as { code?: number }).code === 11000) {
      return Response.json({ error: duplicateSlugMessage(slug) }, { status: 400 });
    }
    console.error("[Blog create]", err);
    return Response.json({ error: "Could not save the post" }, { status: 500 });
  }
}
