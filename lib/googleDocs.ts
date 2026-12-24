/**
 * Turns the HTML of a Google Docs "Web Page" download into blog fields.
 * Browser only (uses DOMParser). The server sanitizes the result again on save.
 */
import {
  BlogFaq,
  BlogSection,
  BlogSubsection,
  emptySection,
  emptySubsection,
  trimWords,
} from "./blogTypes";

export interface ImportedDoc {
  title: string;
  slug: string;
  category: string;
  author: string;
  intro: string;
  excerpt: string;
  seoTitle: string;
  seoDescription: string;
  sections: BlogSection[];
  faqs: BlogFaq[];
  skippedImages: number;
}

export const MAPPING_RULES: [string, string][] = [
  ["Heading 1 (or Title style)", "Post title"],
  ["Paragraphs before the first Heading 2", "Intro"],
  ["Heading 2", "New section"],
  ["Heading 3 inside a section", "New subsection; following content belongs to it"],
  ["Paragraphs", "Paragraphs in the current section or subsection"],
  ["Bulleted / numbered lists", "Lists in the same text, in document order"],
  ["Heading 2 containing “FAQ” or “Frequently Asked Questions”", "FAQ mode: each Heading 3 is a question, what follows is its answer"],
  ["Bold, italic, underline, links", "Kept. Google redirect links are unwrapped"],
  ["“Title:”, “URL Slug:” / “Slug:”, “Category:”, “Author:”", "Matching form fields"],
  ["“Intro Paragraph:”, “Card Excerpt:” / “Excerpt:”", "Intro and card excerpt (excerpt trimmed to 30 words)"],
  ["“SEO Title:” / “SEO Meta Title:”", "Meta title"],
  ["“Description:” / “SEO Description:” / “SEO Meta Description:”", "Meta description"],
  ["“Primary Keyword:”", "Meta title, only if no SEO title is given"],
];

type MetaKey =
  | "title" | "slug" | "category" | "author" | "intro" | "excerpt"
  | "seoTitle" | "seoDescription" | "keyword";

const LABELS: Record<string, MetaKey> = {
  "title": "title",
  "url slug": "slug",
  "slug": "slug",
  "category": "category",
  "author": "author",
  "intro paragraph": "intro",
  "card excerpt": "excerpt",
  "excerpt": "excerpt",
  "seo title": "seoTitle",
  "seo meta title": "seoTitle",
  "description": "seoDescription",
  "seo description": "seoDescription",
  "seo meta description": "seoDescription",
  "primary keyword": "keyword",
};

/* Inside the body, only labels that cannot be mistaken for prose are treated as metadata. */
const BODY_SAFE = new Set([
  "url slug", "card excerpt", "seo title", "seo meta title",
  "seo description", "seo meta description", "primary keyword",
]);

interface Style { bold?: boolean; italic?: boolean; underline?: boolean }

function readStyle(css: string): Style {
  const style: Style = {};
  const weight = /font-weight\s*:\s*([a-z0-9]+)/i.exec(css)?.[1];
  if (weight) style.bold = weight === "bold" || Number(weight) >= 600;
  const italic = /font-style\s*:\s*([a-z]+)/i.exec(css)?.[1];
  if (italic) style.italic = italic === "italic";
  const deco = /text-decoration(?:-line)?\s*:\s*([^;]+)/i.exec(css)?.[1];
  if (deco) style.underline = deco.includes("underline");
  return style;
}

function classStyles(doc: Document): Map<string, Style> {
  const map = new Map<string, Style>();
  const css = Array.from(doc.querySelectorAll("style"), (s) => s.textContent || "").join("\n");
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const selector of selectors.split(",")) {
      const name = /^\s*(?:span)?\.([\w-]+)\s*$/.exec(selector)?.[1];
      if (name) map.set(name, { ...map.get(name), ...readStyle(body) });
    }
  }
  return map;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function unwrapLink(href: string): string {
  try {
    const url = new URL(href);
    if (/(^|\.)google\.com$/.test(url.hostname) && url.pathname === "/url") {
      return url.searchParams.get("q") || href;
    }
  } catch {
    /* relative or anchor link */
  }
  return href;
}

function inline(node: Node, styles: Map<string, Style>, inLink = false): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeHtml((node.textContent || "").replace(/\u00a0/g, " "));
  }
  if (!(node instanceof Element)) return "";
  const tag = node.tagName.toLowerCase();
  if (tag === "br") return "<br>";
  if (tag === "img" || tag === "style" || tag === "script" || tag === "sup" && node.querySelector("a[href^='#cmnt']")) return "";

  const isLink = tag === "a" && !!node.getAttribute("href");
  let html = Array.from(node.childNodes, (c) => inline(c, styles, inLink || isLink)).join("");
  if (!html) return "";

  if (isLink) {
    const href = unwrapLink(node.getAttribute("href")!);
    // In-document anchors and comment markers point nowhere once imported.
    return href.startsWith("#") ? html : `<a href="${escapeHtml(href)}">${html}</a>`;
  }

  const style: Style = {};
  for (const cls of Array.from(node.classList)) Object.assign(style, styles.get(cls));
  Object.assign(style, readStyle(node.getAttribute("style") || ""));
  if (tag === "b" || tag === "strong") style.bold = true;
  if (tag === "i" || tag === "em") style.italic = true;
  if (tag === "u") style.underline = true;

  if (!html.trim()) return html;
  if (style.underline && !inLink && !node.querySelector("a[href]")) html = `<u>${html}</u>`;
  if (style.italic) html = `<em>${html}</em>`;
  if (style.bold) html = `<strong>${html}</strong>`;
  if (tag === "sup" || tag === "sub") html = `<${tag}>${html}</${tag}>`;
  return html;
}

/* Google splits one run of bold text into several spans, so join neighbouring tags. */
const tidy = (html: string) => html.replace(/<\/(strong|em|u)>(\s*)<\1>/g, "$2").trim();

function listHtml(list: Element, styles: Map<string, Style>): string {
  const tag = list.tagName.toLowerCase();
  const start = Number(list.getAttribute("start"));
  const items = Array.from(list.children)
    .filter((li) => li.tagName === "LI")
    .map((li) => {
      const nested: string[] = [];
      const own = Array.from(li.childNodes)
        .map((c) => {
          if (c instanceof Element && /^(UL|OL)$/.test(c.tagName)) {
            nested.push(listHtml(c, styles));
            return "";
          }
          return inline(c, styles);
        })
        .join("");
      return `<li>${tidy(own)}${nested.join("")}</li>`;
    })
    .join("");
  return `<${tag}${tag === "ol" && start > 1 ? ` start="${start}"` : ""}>${items}</${tag}>`;
}

function tableHtml(table: Element, styles: Map<string, Style>): string {
  const rows = Array.from(table.querySelectorAll("tr"), (tr) =>
    `<tr>${Array.from(tr.children, (td) => `<td>${tidy(inline(td, styles))}</td>`).join("")}</tr>`
  );
  return `<table><tbody>${rows.join("")}</tbody></table>`;
}

export function parseGoogleDoc(source: string): ImportedDoc {
  const doc = new DOMParser().parseFromString(source, "text/html");
  const styles = classStyles(doc);

  const out: ImportedDoc = {
    title: "", slug: "", category: "", author: "", intro: "", excerpt: "",
    seoTitle: "", seoDescription: "", sections: [], faqs: [], skippedImages: 0,
  };
  const meta: Partial<Record<MetaKey, string>> = {};
  const intro: string[] = [];
  let section: BlogSection | null = null;
  let sub: BlogSubsection | null = null;
  let faqMode = false;
  let faq: BlogFaq | null = null;
  let pendingLabel: { key: MetaKey; raw: string } | null = null;

  const append = (html: string) => {
    if (faqMode) {
      if (faq) faq.answer += html;
    } else if (sub) sub.text += html;
    else if (section) section.text += html;
    else intro.push(html);
  };

  const flushLabel = () => {
    // A label with no value line after it was just ordinary text.
    if (pendingLabel) append(`<p>${escapeHtml(pendingLabel.raw)}</p>`);
    pendingLabel = null;
  };

  const addImages = (el: Element) => {
    for (const img of Array.from(el.querySelectorAll("img"))) {
      const src = img.getAttribute("src") || "";
      const target = sub || section;
      if (/^https?:\/\//i.test(src) && target && !faqMode && !target.image.url) {
        target.image = { url: src, alt: img.getAttribute("alt") || "", publicId: "" };
      } else {
        out.skippedImages++;
      }
    }
  };

  const paragraph = (el: Element) => {
    addImages(el);
    const text = (el.textContent || "").replace(/\u00a0/g, " ").trim();
    if (!text) return;

    const beforeBody = !section && !faqMode;
    if (pendingLabel) {
      meta[pendingLabel.key] = text;
      pendingLabel = null;
      return;
    }

    const match = /^([A-Za-z ]{3,30}?)\s*:\s*-?\s*(.*)$/.exec(text);
    const label = (match ? match[1] : text).toLowerCase().replace(/\s+/g, " ").trim();
    const key = Object.hasOwn(LABELS, label) ? LABELS[label] : undefined;
    if (key && (beforeBody || BODY_SAFE.has(label))) {
      if (match?.[2]) meta[key] = match[2].trim();
      else pendingLabel = { key, raw: text };
      return;
    }

    const html = tidy(Array.from(el.childNodes, (c) => inline(c, styles)).join(""));
    if (html) append(`<p>${html}</p>`);
  };

  const walk = (parent: Element) => {
    for (const el of Array.from(parent.children)) {
      const tag = el.tagName.toLowerCase();
      const text = (el.textContent || "").replace(/\u00a0/g, " ").trim();
      const isTitle = tag === "h1" || (tag === "p" && el.classList.contains("title"));

      if (isTitle || /^h[2-6]$/.test(tag)) {
        addImages(el);
        if (!text) continue;
        flushLabel();
        if (isTitle && !out.title) {
          out.title = text;
        } else if (isTitle || tag === "h2") {
          faqMode = /\bfaqs?\b|frequently asked questions/i.test(text);
          faq = null;
          sub = null;
          section = faqMode ? section : { ...emptySection(), heading: text };
          if (!faqMode) out.sections.push(section!);
        } else if (tag === "h3" && faqMode) {
          faq = { question: text, answer: "" };
          out.faqs.push(faq);
        } else if (tag === "h3" && section) {
          sub = { ...emptySubsection(), subheading: text };
          section.subsections.push(sub);
        } else {
          append(`<p><strong>${escapeHtml(text)}</strong></p>`);
        }
      } else if (tag === "p") {
        paragraph(el);
      } else if (tag === "ul" || tag === "ol") {
        flushLabel();
        addImages(el);
        append(listHtml(el, styles));
      } else if (tag === "table") {
        flushLabel();
        append(tableHtml(el, styles));
      } else {
        walk(el);
      }
    }
  };

  walk(doc.body);
  flushLabel();

  out.title ||= meta.title || "";
  out.slug = meta.slug || "";
  out.category = meta.category || "";
  out.author = meta.author || "";
  out.intro = (meta.intro ? `<p>${escapeHtml(meta.intro)}</p>` : "") + intro.join("");
  out.excerpt = trimWords(meta.excerpt || "", 30);
  out.seoTitle = meta.seoTitle || meta.keyword || "";
  out.seoDescription = meta.seoDescription || "";
  return out;
}
