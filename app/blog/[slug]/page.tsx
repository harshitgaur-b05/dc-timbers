import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import EnquiryForm from "@/components/EnquiryForm";
import { categoryCounts, excerptOf, getPublished, getPublishedBySlug } from "@/lib/blog";
import { Blog, BlogBlock, BlogImage, formatDate, readMinutes, stripHtml } from "@/lib/blogTypes";
import { SITE } from "@/lib/site";

type Params = { params: Promise<{ slug: string }> };

export const revalidate = 3600;

// Without a database at build time, pages are generated on first request instead.
export async function generateStaticParams() {
  try {
    return (await getPublished()).map((p) => ({ slug: p.slug }));
  } catch {
    return [];
  }
}

const absolute = (url: string) => new URL(url, SITE.url).toString();

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedBySlug(slug);
  if (!post) notFound();

  const title = post.seoTitle || `${post.title} | ${SITE.name}`;
  const description = post.seoDescription || excerptOf(post);
  const url = `/blog/${post.slug}`;
  const images = post.heroImage.url
    ? [{ url: post.heroImage.url, alt: post.heroImage.alt || post.title }]
    : undefined;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      siteName: SITE.name,
      title,
      description,
      url,
      images,
      publishedTime: post.publishDate ?? undefined,
      modifiedTime: post.updatedAt ?? undefined,
      authors: [post.author],
    },
    twitter: {
      card: images ? "summary_large_image" : "summary",
      title,
      description,
      images: images?.map((i) => i.url),
    },
  };
}

function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

function Figure({ image, fallbackAlt, hero = false }: { image: BlogImage; fallbackAlt: string; hero?: boolean }) {
  if (!image.url) return null;
  return (
    // The whole photo is shown: portrait and landscape uploads keep their own shape
    <figure className="my-6">
      <Image
        src={image.url}
        alt={image.alt || fallbackAlt}
        width={1600}
        height={900}
        sizes="(max-width: 1024px) 100vw, 66vw"
        className="mx-auto block h-auto w-auto max-w-full max-h-[640px] border-2"
        style={{ borderColor: "var(--color-primary)" }}
        loading={hero ? "eager" : "lazy"}
        fetchPriority={hero ? "high" : "auto"}
      />
    </figure>
  );
}

/* All HTML rendered here is sanitized by lib/sanitize.ts before it is saved. */
function Block({ block, alt }: { block: BlogBlock; alt: string }) {
  return (
    <>
      {block.text && <div dangerouslySetInnerHTML={{ __html: block.text }} />}
      {block.listItems.length > 0 && (
        <ul>
          {block.listItems.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )}
      <Figure image={block.image} fallbackAlt={alt} />
    </>
  );
}

const boxStyle = { backgroundColor: "var(--color-surface)", borderColor: "var(--color-primary)" };
const headline = { fontFamily: "var(--font-headline)", color: "var(--color-primary)" };

function SideBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border p-5" style={{ ...boxStyle, borderColor: "var(--color-outline-variant)" }}>
      <h2 className="text-xl font-black uppercase mb-3 pb-2 border-b-2" style={{ ...headline, borderColor: "var(--color-primary)" }}>{title}</h2>
      {children}
    </div>
  );
}

function CtaButton() {
  return (
    <a
      href="#quote"
      className="pressable inline-flex items-center justify-center px-5 py-2.5 text-white font-black uppercase border-2 shrink-0"
      style={{ fontFamily: "var(--font-headline)", backgroundColor: "var(--color-warning-orange)", borderColor: "var(--color-primary)" }}
    >
      Get a Quote
    </a>
  );
}

function PostLink({ post, label, align }: { post: Blog; label: string; align: "left" | "right" }) {
  return (
    <Link href={`/blog/${post.slug}`} className={`blog-card border-2 p-5  ${align === "right" ? "sm:text-right sm:col-start-2" : ""}`} style={boxStyle}>
      <span className="block text-xs uppercase opacity-60" style={{ fontFamily: "var(--font-mono)" }}>{label}</span>
      <span className="block font-black uppercase" style={headline}>{post.title}</span>
    </Link>
  );
}

export default async function BlogPostDetailPage({ params }: Params) {
  const { slug } = await params;
  // Database errors are left to throw so a temporary outage is never cached as a 404.
  const post = await getPublishedBySlug(slug);
  if (!post) notFound();

  const all = await getPublished();
  const index = all.findIndex((p) => p.slug === post.slug);
  const newer = index > 0 ? all[index - 1] : null;
  const older = index >= 0 ? (all[index + 1] ?? null) : null;
  const latest = all.filter((p) => p.slug !== post.slug).slice(0, 5);
  const url = absolute(`/blog/${post.slug}`);
  const contents = post.sections
    .map((section, i) => ({ id: `section-${i + 1}`, heading: section.heading }))
    .filter((item) => item.heading);

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.seoDescription || excerptOf(post),
    image: post.heroImage.url ? [absolute(post.heroImage.url)] : undefined,
    datePublished: post.publishDate ?? undefined,
    dateModified: post.updatedAt ?? undefined,
    author: { "@type": /team/i.test(post.author) ? "Organization" : "Person", name: post.author },
    publisher: { "@type": "Organization", name: SITE.name, logo: { "@type": "ImageObject", url: absolute(SITE.logo) } },
    mainEntityOfPage: url,
  };
  const faqLd = post.faqs.length > 0 && {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: post.faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: stripHtml(f.answer) },
    })),
  };

  return (
    <article>
      <JsonLd data={articleLd} />
      {faqLd && <JsonLd data={faqLd} />}

      <header className="blueprint-grid border-b" style={{ backgroundColor: "var(--color-surface-container-low)", borderColor: "var(--color-outline-variant)" }}>
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-8 lg:gap-12 items-center">
          <div>
          <nav aria-label="Breadcrumb" className="flex items-center gap-3 mb-5text-xs uppercase tracking-widest" style={{ fontFamily: "var(--font-mono)" }}>
            <Link href="/blog" className="hover:underline opacity-60">Blog</Link>
            <span className="opacity-40" aria-hidden="true">/</span>
            <Link
              href={`/blog?category=${encodeURIComponent(post.category)}`}
              className="pressable inline-block px-3 py-1 font-black text-white"
              style={{ backgroundColor: "var(--color-primary)" }}
            >
              {post.category}
            </Link>
          </nav>
          <h1 className="text-4xl md:text-6xl font-black uppercase leading-none mb-6 text-balance" style={headline}>
            {post.title}
          </h1>
          <p className="flex flex-wrap gap-x-3gap-y-1 text-xs uppercase tracking-widest" style={{ fontFamily: "var(--font-mono)", color: "var(--color-outline)" }}>
            <span className="font-bold" style={{ color: "var(--color-primary)" }}>{post.author}</span>
            {post.publishDate && <time dateTime={post.publishDate}>{formatDate(post.publishDate)}</time>}
            <span>{readMinutes(post)} min read</span>
          </p>
          </div>

          <div id="quote" className="scroll-mt-48 w-full max-w-md lg:justify-self-end p-4 border-2" style={boxStyle}>
            <h2 className="text-lg font-black uppercase mb-2" style={headline}>
              Get a Free Quote
            </h2>
            <EnquiryForm compact />
          </div>
        </div>
      </header>

      <div className="py-10 px-4 sm:px-8 max-w-7xl mx-auto w-full">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 lg:gap-14">
        <div className="lg:col-span-2 min-w-0">
          <Figure image={post.heroImage} fallbackAlt={post.title} hero />
          <div className="blog-body">
            {post.intro && <div className="blog-intro" dangerouslySetInnerHTML={{ __html: post.intro }} />}

            {contents.length > 1 && (
              <nav aria-label="In this article" className="my-8 border-l-4 px-5 py-4" style={{ borderColor: "var(--color-warning-orange)", backgroundColor: "var(--color-surface-container-low)" }}>
                <p className="!mb-2 text-xs font-bold uppercase tracking-widest" style={{ fontFamily: "var(--font-mono)" }}>In this article</p>
                <ol className="!mb-0 text-base">
                  {contents.map((item) => (
                    <li key={item.id}><a href={`#${item.id}`}>{item.heading}</a></li>
                  ))}
                </ol>
              </nav>
            )}

            {post.sections.map((section, i) => (
              <section key={i} id={`section-${i + 1}`}>
                {section.heading && <h2>{section.heading}</h2>}
                <Block block={section} alt={section.heading || post.title} />
                {section.subsections.map((sub, j) => (
                  <div key={j}>
                    {sub.subheading && <h3>{sub.subheading}</h3>}
                    <Block block={sub} alt={sub.subheading || post.title} />
                  </div>
                ))}
              </section>
            ))}

            {post.faqs.length > 0 && (
              <section>
                <h2>Frequently Asked Questions</h2>
                {post.faqs.map((faq, i) => (
                  <details key={i} className="blog-faq" open={i === 0}>
                    <summary>
                      <h3>{faq.question}</h3>
                      <span className="material-symbols-outlined shrink-0" aria-hidden="true">add</span>
                    </summary>
                    <div dangerouslySetInnerHTML={{ __html: faq.answer }} />
                  </details>
                ))}
              </section>
            )}
          </div>
        </div>

        <aside>
          <div className="lg:sticky lg:top-44 lg:max-h-[calc(100vh-12rem)] lg:overflow-y-auto flex flex-col gap-6">
            <div className="hidden lg:block border-2 p-5 text-white" style={{ backgroundColor: "var(--color-primary)", borderColor: "var(--color-primary)" }}>
              <h2 className="text-2xl font-black uppercase mb-2" style={{ fontFamily: "var(--font-headline)" }}>
                Need timber or fencing?
              </h2>
              <p className="text-sm opacity-80 mb-4">
                Trade and public supply from Long Buckby. Call{" "}
                <a href={`tel:${SITE.phone}`} className="underline font-bold">{SITE.phoneDisplay}</a> or send us your list.
              </p>
              <CtaButton />
            </div>

            <SideBox title="Categories">
              <ul className="text-sm flex flex-col gap-2">
                {categoryCounts(all).map((c) => (
                  <li key={c.name}>
                    <Link href={`/blog?category=${encodeURIComponent(c.name)}`} className="flex justify-between gap-2 hover:underline">
                      <span>{c.name}</span>
                      <span className="opacity-60">{c.count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </SideBox>

            {latest.length > 0 && (
              <SideBox title="Latest posts">
                <ul className="text-sm flex flex-col gap-3">
                  {latest.map((p) => (
                    <li key={p._id}>
                      <Link href={`/blog/${p.slug}`} className="group flex gap-3 items-start">
                        {p.heroImage.url && (
                          <span className="relative w-16 h-12 shrink-0 overflow-hidden">
                            <Image src={p.heroImage.url} alt="" fill sizes="64px" className="object-cover" />
                          </span>
                        )}
                        <span>
                          <span className="block font-bold leading-snug group-hover:underline">{p.title}</span>
                          <span className="block text-xs opacity-60">{formatDate(p.publishDate)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </SideBox>
            )}
          </div>
        </aside>
      </div>

      {(older || newer) && (
        <nav aria-label="More articles" className="mt-12 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {older && <PostLink post={older} label="← Previous" align="left" />}
          {newer && <PostLink post={newer} label="Next →" align="right" />}
        </nav>
      )}
      </div>
    </article>
  );
}
