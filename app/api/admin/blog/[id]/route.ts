import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/mongodb";
import BlogPost from "@/models/BlogPost";
import { getAdminSession } from "@/lib/auth";
import {
  BlogInputError,
  LEGACY_FIELDS,
  cleanInput,
  duplicateSlugMessage,
  revalidateBlog,
  toBlog,
} from "@/lib/blog";

type Params = { params: Promise<{ id: string }> };

const unauthorized = () => Response.json({ error: "Unauthorized" }, { status: 401 });
const notFound = () => Response.json({ error: "Not found" }, { status: 404 });

export async function GET(_req: Request, { params }: Params) {
  if (!(await getAdminSession())) return unauthorized();
  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  await connectDB();
  const doc = await BlogPost.findById(id).lean();
  return doc ? Response.json(toBlog(doc)) : notFound();
}

/** Partial update: only the fields sent are changed. */
async function update(request: Request, { params }: Params) {
  if (!(await getAdminSession())) return unauthorized();
  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  await connectDB();
  let slug = "";
  try {
    const patch = cleanInput(await request.json().catch(() => null));
    const raw = await BlogPost.findById(id).lean<Record<string, unknown>>();
    if (!raw) return notFound();
    const current = toBlog(raw);

    // An empty slug never replaces the existing one.
    if (!patch.slug) delete patch.slug;
    slug = patch.slug || current.slug;
    if (slug !== current.slug && (await BlogPost.exists({ slug, _id: { $ne: id } }))) {
      throw new BlogInputError(duplicateSlugMessage(slug));
    }

    // A legacy post is written out in full so nothing is lost when its old fields go.
    const isLegacy = raw.isActive === undefined;
    const { _id, createdAt, updatedAt, publishDate, ...existing } = current;
    const next: Record<string, unknown> = isLegacy ? { ...existing, ...patch } : { ...patch };
    const active = patch.isActive ?? current.isActive;
    if (publishDate) next.publishDate = publishDate;
    else if (active) next.publishDate = new Date();

    const doc = await BlogPost.findByIdAndUpdate(
      id,
      {
        $set: next,
        ...(isLegacy && { $unset: Object.fromEntries(LEGACY_FIELDS.map((f) => [f, 1])) }),
      },
      { returnDocument: "after", strict: false, runValidators: true }
    ).lean();
    if (!doc) return notFound();

    revalidateBlog(current.slug, slug);
    return Response.json(toBlog(doc));
  } catch (err) {
    if (err instanceof BlogInputError) return Response.json({ error: err.message }, { status: 400 });
    if ((err as { code?: number }).code === 11000) {
      return Response.json({ error: duplicateSlugMessage(slug) }, { status: 400 });
    }
    console.error("[Blog update]", err);
    return Response.json({ error: "Could not save the post" }, { status: 500 });
  }
}

export { update as PATCH, update as PUT };

export async function DELETE(_req: Request, { params }: Params) {
  if (!(await getAdminSession())) return unauthorized();
  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  await connectDB();
  const doc = await BlogPost.findByIdAndDelete(id).lean<{ slug: string }>();
  if (!doc) return notFound();
  revalidateBlog(doc.slug);
  return Response.json({ success: true });
}
