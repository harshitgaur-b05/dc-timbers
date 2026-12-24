/** Server-only blog queries, input cleaning and cache revalidation. */
import { cache } from "react";
import { revalidatePath } from "next/cache";
import { connectDB } from "@/lib/mongodb";
import BlogPost from "@/models/BlogPost";
import { cleanHtml } from "@/lib/sanitize";
import { SITE } from "@/lib/site";
import {
  Blog,
  BlogFields,
  BlogImage,
  BlogSection,
  BlogSubsection,
  slugify,
  stripHtml,
  trimWords,
} from "@/lib/blogTypes";

const DEFAULT_CATEGORY = "General";

export const LEGACY_FIELDS = [
  "published",
  "publishedAt",
  "coverImage",
  "content",
  "metaTitle",
  "metaDescription",
] as const;

/** Matches published posts, including ones saved before `isActive` existed. */
export const PUBLISHED = {
  $or: [{ isActive: true }, { isActive: { $exists: false }, published: true }],
};

/* ── Reading ──────────────────────────────────────────────────────────────── */

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

/* eslint-disable @typescript-eslint/no-explicit-any */
function toImage(v: any): BlogImage {
  return { url: str(v?.url), alt: str(v?.alt), publicId: str(v?.publicId) };
}

/** Converts a raw database document (current or legacy shape) into a plain Blog. */
export function toBlog(doc: any): Blog {
  const legacy = doc.isActive === undefined;
  const sections: any[] =
    legacy && !doc.sections?.length && doc.content
      ? [{ heading: "", text: cleanHtml(doc.content) }]
      : doc.sections || [];

  return {
    _id: String(doc._id),
    title: doc.title || "",
    slug: doc.slug || "",
    intro: doc.intro || "",
    excerpt: doc.excerpt || "",
    category: doc.category || DEFAULT_CATEGORY,
    tags: [...(doc.tags || [])],
    author: doc.author || SITE.defaultAuthor,
    heroImage: toImage(doc.heroImage?.url || !doc.coverImage ? doc.heroImage : { url: doc.coverImage }),
    sections: sections.map((s) => ({
      heading: s.heading || "",
      text: s.text || "",
      listItems: [...(s.listItems || [])],
      image: toImage(s.image),
      subsections: (s.subsections || []).map((sub: any) => ({
        subheading: sub.subheading || "",
        text: sub.text || "",
        listItems: [...(sub.listItems || [])],
        image: toImage(sub.image),
      })),
    })),
    faqs: (doc.faqs || []).map((f: any) => ({ question: f.question || "", answer: f.answer || "" })),
    seoTitle: doc.seoTitle || doc.metaTitle || "",
    seoDescription: doc.seoDescription || doc.metaDescription || "",
    isActive: legacy ? !!doc.published : !!doc.isActive,
    priority: Number(doc.priority) || 0,
    publishDate: iso(doc.publishDate || doc.publishedAt),
    createdAt: iso(doc.createdAt),
    updatedAt: iso(doc.updatedAt),
  };
}

/** Excerpt shown on cards and used as the fallback meta description. */
export function excerptOf(post: Blog): string {
  return post.excerpt || trimWords(stripHtml(post.intro || post.sections[0]?.text || ""), 30);
}

const byDate = (a: Blog, b: Blog) =>
  (b.publishDate || b.createdAt || "").localeCompare(a.publishDate || a.createdAt || "");

/** All published posts, newest first. Cached for the duration of one request. */
export const getPublished = cache(async (): Promise<Blog[]> => {
  await connectDB();
  const docs = await BlogPost.find(PUBLISHED).lean();
  return docs.map(toBlog).sort(byDate);
});

/** Priority posts first, then newest. */
export const byPriority = (posts: Blog[]) =>
  [...posts].sort((a, b) => b.priority - a.priority || byDate(a, b));

export const getPublishedBySlug = cache(async (slug: string): Promise<Blog | null> => {
  await connectDB();
  const doc = await BlogPost.findOne({ slug, ...PUBLISHED }).lean();
  return doc ? toBlog(doc) : null;
});

export function categoryCounts(posts: Blog[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const p of posts) counts.set(p.category, (counts.get(p.category) || 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name));
}

/** Listing shape for the public API: everything except section and FAQ bodies. */
export function toSummary(post: Blog) {
  const { sections: _sections, faqs: _faqs, intro: _intro, ...rest } = post;
  return { ...rest, excerpt: excerptOf(post) };
}

/* ── Writing ──────────────────────────────────────────────────────────────── */

export class BlogInputError extends Error {}

function cleanUrl(v: unknown): string {
  const url = str(v);
  return /^(https?:\/\/|\/(?!\/))/i.test(url) ? url : "";
}

function cleanImage(v: any): BlogImage {
  return { url: cleanUrl(v?.url), alt: str(v?.alt), publicId: str(v?.publicId) };
}

const cleanList = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);

function cleanBlock(v: any) {
  return { text: cleanHtml(v?.text), listItems: cleanList(v?.listItems), image: cleanImage(v?.image) };
}

function cleanSections(v: unknown): BlogSection[] {
  if (!Array.isArray(v)) return [];
  return v.map((s) => ({
    heading: str(s?.heading),
    ...cleanBlock(s),
    subsections: (Array.isArray(s?.subsections) ? s.subsections : []).map(
      (sub: any): BlogSubsection => ({ subheading: str(sub?.subheading), ...cleanBlock(sub) })
    ),
  }));
}

/**
 * Validates and sanitizes only the fields present in `body`, so partial updates
 * leave everything else untouched.
 */
export function cleanInput(body: any): Partial<BlogFields> {
  if (!body || typeof body !== "object") throw new BlogInputError("Invalid request body");
  const out: Partial<BlogFields> = {};
  const has = (k: string) => body[k] !== undefined;

  for (const key of ["title", "author", "seoTitle", "seoDescription", "category"] as const) {
    if (has(key)) out[key] = str(body[key]);
  }
  if (has("title") && !out.title) throw new BlogInputError("Title is required");
  if (has("category") && !out.category) throw new BlogInputError("Category is required");
  if (has("author") && !out.author) out.author = SITE.defaultAuthor;
  if (has("slug")) out.slug = slugify(str(body.slug));
  if (has("intro")) out.intro = cleanHtml(body.intro);
  if (has("excerpt")) out.excerpt = str(body.excerpt);
  if (has("tags")) out.tags = cleanList(body.tags);
  if (has("heroImage")) out.heroImage = cleanImage(body.heroImage);
  if (has("sections")) out.sections = cleanSections(body.sections);
  if (has("faqs")) {
    out.faqs = (Array.isArray(body.faqs) ? body.faqs : [])
      .map((f: any) => ({ question: str(f?.question), answer: cleanHtml(f?.answer) }))
      .filter((f: { question: string; answer: string }) => f.question && f.answer);
  }
  if (has("isActive")) out.isActive = !!body.isActive;
  if (has("priority")) out.priority = Number.isFinite(Number(body.priority)) ? Number(body.priority) : 0;
  return out;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export const duplicateSlugMessage = (slug: string) =>
  `The slug "${slug}" is already used by another post. Choose a different one.`;

/**
 * Refreshes every page that can show a post. All post pages are included because
 * their sidebar and previous/next links would otherwise keep listing a removed draft.
 */
export function revalidateBlog(...slugs: (string | undefined)[]) {
  revalidatePath("/");
  revalidatePath("/blog");
  revalidatePath("/blog/[slug]", "page");
  for (const slug of new Set(slugs.filter(Boolean))) revalidatePath(`/blog/${slug}`);
  revalidatePath("/sitemap.xml");
}
