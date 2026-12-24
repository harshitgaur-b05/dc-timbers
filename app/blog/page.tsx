import type { Metadata } from "next";
import Link from "next/link";
import BlogCard from "@/components/BlogCard";
import EnquiryForm from "@/components/EnquiryForm";
import { byPriority, categoryCounts, getPublished } from "@/lib/blog";
import type { Blog } from "@/lib/blogTypes";

const title = "Timber & Fencing Knowledge Base & Blog";
const description =
  "Guides, trade advice, installation tips, and timber maintenance updates from the UK Timber & Fencing team.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/blog" },
};

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category } = await searchParams;
  let posts: Blog[] = [];
  try {
    posts = byPriority(await getPublished());
  } catch (e) {
    console.error("[BlogPage] DB error:", e);
  }
  const categories = categoryCounts(posts);
  const visible = category ? posts.filter((p) => p.category === category) : posts;

  const chip = (label: string, count: number, href: string, active: boolean) => (
    <Link
      key={label}
      href={href}
      aria-current={active ? "page" : undefined}
      className="pressable px-4 py-2 border-2 text-sm font-black uppercase inline-flex items-center gap-2"
      style={{
        fontFamily: "var(--font-headline)",
        borderColor: "var(--color-primary)",
        backgroundColor: active ? "var(--color-primary)" : "transparent",
        color: active ? "white" : "var(--color-primary)",
      }}
    >
      {label}
      <span className="text-xs opacity-60" style={{ fontFamily: "var(--font-mono)" }}>{count}</span>
    </Link>
  );

  return (
    <>
      <header className="blueprint-grid text-white" style={{ backgroundColor: "var(--color-primary)" }}>
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-8 lg:gap-12 items-center">
          <div>
            <p className="text-xs uppercase tracking-widest font-bold mb-3" style={{ fontFamily: "var(--font-mono)", color: "var(--color-secondary-fixed-dim)" }}>
              From the yard
            </p>
            <h1 className="text-4xl sm:text-6xl font-black uppercase leading-none mb-4 text-balance" style={{ fontFamily: "var(--font-headline)" }}>
              Timber Journal &amp; Trade Advice
            </h1>
            <p className="text-base sm:text-lg opacity-80 max-w-xl">
              Industry guides, timber treatments, fencing installations, and yard news.
            </p>
          </div>

          <div
            className="w-full max-w-md lg:justify-self-end p-4 border-2"
            style={{
              backgroundColor: "var(--color-surface)",
              borderColor: "var(--color-warning-orange)",
              color: "var(--color-on-surface)",
            }}
          >
            <h2
              className="text-lg font-black uppercase mb-2"
              style={{ fontFamily: "var(--font-headline)", color: "var(--color-primary)" }}
            >
              Get a Free Quote
            </h2>
            <EnquiryForm compact />
          </div>
        </div>
      </header>

      <div className="py-10 sm:py-14 px-4 sm:px-8 max-w-7xl mx-auto w-full">
      {categories.length > 0 && (
        <nav aria-label="Filter by category" className="flex flex-wrap gap-2 mb-8">
          {chip("All", posts.length, "/blog", !category)}
          {categories.map((c) =>
            chip(c.name, c.count, `/blog?category=${encodeURIComponent(c.name)}`, category === c.name)
          )}
        </nav>
      )}

      {visible.length === 0 ? (
        <div className="p-12 border-2 text-center" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-primary)" }}>
          <span className="material-symbols-outlined text-5xl mb-2 block" style={{ color: "var(--color-secondary)" }} aria-hidden="true">
            article
          </span>
          <h2 className="text-2xl font-bold uppercase mb-1" style={{ fontFamily: "var(--font-headline)" }}>
            {category ? `No articles in ${category}` : "No Articles Published Yet"}
          </h2>
          <p className="text-sm opacity-70">
            {category ? <Link href="/blog" className="underline">View all articles</Link> : "Check back soon for news and trade guides from our team."}
          </p>
        </div>
      ) : (
        <div key={category || "all"} className="stagger grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {visible.map((post) => (
            <BlogCard key={post._id} post={post} />
          ))}
        </div>
      )}
      </div>
    </>
  );
}
