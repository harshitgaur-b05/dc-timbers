import Image from "next/image";
import Link from "next/link";
import { excerptOf } from "@/lib/blog";
import { Blog, formatDate, readMinutes } from "@/lib/blogTypes";

const headline = { fontFamily: "var(--font-headline)" };
const mono = { fontFamily: "var(--font-mono)" };

export default function BlogCard({ post }: { post: Blog }) {
  // With no hero image, use the first photo from inside the article
  const image = post.heroImage.url
    ? post.heroImage
    : post.sections.flatMap((s) => [s.image, ...s.subsections.map((sub) => sub.image)]).find((i) => i.url);

  return (
    <Link
      href={`/blog/${post.slug}`}
      className="blog-card group border-2 flex flex-col"
      style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-primary)" }}
    >
      <div className="aspect-[16/10] border-b-2 relative overflow-hidden" style={{ borderColor: "var(--color-primary)" }}>
        {image ? (
          <Image
            src={image.url}
            alt={image.alt || post.title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-105 motion-reduce:transition-none"
          />
        ) : (
          // Without a photo, the category is set large on a timber-brown panel.
          <div className="absolute inset-0 blueprint-grid flex items-end p-5" style={{ backgroundColor: "var(--color-primary-container)" }} aria-hidden="true">
            <span className="text-4xl font-black uppercase leading-none text-white/25 line-clamp-2" style={headline}>
              {post.category}
            </span>
          </div>
        )}
        <span className="absolute top-3 left-3 max-w-[80%] truncate notched-tag pl-3 pr-5 py-1 text-xs font-black uppercase text-white" style={{ ...mono, backgroundColor: "var(--color-primary)" }}>
          {post.category}
        </span>
      </div>

      <div className="p-5 sm:p-6 flex-1 flex flex-col gap-3">
        <p className="text-[11px] uppercase tracking-widest" style={{ ...mono, color: "var(--color-outline)" }}>
          {post.publishDate && `${formatDate(post.publishDate)} · `}
          {readMinutes(post)} min read
        </p>
        <h3 className="text-2xl font-black uppercase leading-tight line-clamp-2 text-balance" style={{ ...headline, color: "var(--color-primary)" }}>
          {post.title}
        </h3>
        <p className="text-sm leading-relaxed line-clamp-3" style={{ color: "var(--color-on-surface-variant)" }}>
          {excerptOf(post)}
        </p>

        <div className="mt-auto pt-4 border-t flex items-center justify-between gap-3" style={{ borderColor: "var(--color-outline-variant)" }}>
          <span className="text-xs truncate opacity-70" style={mono}>{post.author}</span>
          <span className="shrink-0 inline-flex items-center gap-1 text-sm font-black uppercase" style={{ ...headline, color: "var(--color-primary)" }}>
            Read more
            <span className="material-symbols-outlined !text-base transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true">
              arrow_forward
            </span>
          </span>
        </div>
      </div>
    </Link>
  );
}
