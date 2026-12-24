import sanitizeHtml from "sanitize-html";

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "strong", "b", "em", "i", "u", "sup", "sub", "a",
    "ul", "ol", "li", "h3", "h4", "blockquote",
    "table", "thead", "tbody", "tr", "th", "td",
  ],
  allowedAttributes: {
    a: ["href", "title", "target", "rel"],
    ol: ["start"],
    th: ["colspan", "rowspan"],
    td: ["colspan", "rowspan"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => {
      const { target: _target, rel: _rel, ...rest } = attribs;
      const external = /^https?:\/\//i.test(rest.href || "");
      return {
        tagName,
        attribs: external ? { ...rest, target: "_blank", rel: "noopener noreferrer" } : rest,
      };
    },
  },
};

const BLOCK_TAG = /<\/?(p|ul|ol|li|h[1-6]|blockquote|table|br)\b/i;

const escapeText = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Plain text typed into the editor becomes paragraphs; HTML passes through the allowlist. */
export function cleanHtml(input: unknown): string {
  let value = typeof input === "string" ? input.trim() : "";
  if (!value) return "";
  if (!BLOCK_TAG.test(value)) {
    const inlineHtml = /<\/?(a|strong|em|b|i|u)\b/i.test(value);
    value = value
      .split(/\n\s*\n/)
      .map((p) => `<p>${(inlineHtml ? p : escapeText(p)).replace(/\n/g, "<br>")}</p>`)
      .join("");
  }
  // Links whose address was rejected are left as plain text.
  return sanitizeHtml(value, OPTIONS).replace(/<a>([\s\S]*?)<\/a>/g, "$1").trim();
}
