/** Blog types and pure helpers. Safe to import from client components. */

export interface BlogImage {
  url: string;
  alt: string;
  publicId?: string;
}

export interface BlogBlock {
  text: string; // HTML
  listItems: string[];
  image: BlogImage;
}

export interface BlogSubsection extends BlogBlock {
  subheading: string;
}

export interface BlogSection extends BlogBlock {
  heading: string;
  subsections: BlogSubsection[];
}

export interface BlogFaq {
  question: string;
  answer: string; // HTML
}

export interface BlogFields {
  title: string;
  slug: string;
  intro: string; // HTML
  excerpt: string;
  category: string;
  tags: string[];
  author: string;
  heroImage: BlogImage;
  sections: BlogSection[];
  faqs: BlogFaq[];
  seoTitle: string;
  seoDescription: string;
  isActive: boolean;
  priority: number;
}

export interface Blog extends BlogFields {
  _id: string;
  publishDate: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export const emptyImage = (): BlogImage => ({ url: "", alt: "", publicId: "" });

export const emptySubsection = (): BlogSubsection => ({
  subheading: "",
  text: "",
  listItems: [],
  image: emptyImage(),
});

export const emptySection = (): BlogSection => ({
  heading: "",
  text: "",
  listItems: [],
  image: emptyImage(),
  subsections: [],
});

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function stripHtml(html: string): string {
  return (html || "")
    .replace(/<\/(p|li|h[1-6]|tr|td|th|blockquote)>|<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function trimWords(value: string, max = 30): string {
  const words = (value || "").trim().split(/\s+/).filter(Boolean);
  return words.length <= max ? words.join(" ") : `${words.slice(0, max).join(" ")}…`;
}

export function readMinutes(post: Pick<Blog, "intro" | "sections" | "faqs">): number {
  const parts: string[] = [post.intro];
  const addBlock = (b: BlogBlock) => parts.push(b.text, ...b.listItems);
  for (const s of post.sections) {
    parts.push(s.heading);
    addBlock(s);
    for (const sub of s.subsections) {
      parts.push(sub.subheading);
      addBlock(sub);
    }
  }
  for (const f of post.faqs) parts.push(f.question, f.answer);
  const words = stripHtml(parts.join(" ")).split(" ").filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function formatDate(value: string | null): string {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/London",
  });
}
