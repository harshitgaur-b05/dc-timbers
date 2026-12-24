"use client";
import { useMemo, useState } from "react";
import { buttonClass, inputClass } from "@/components/admin/ImageField";
import { ImportedDoc, MAPPING_RULES, parseGoogleDoc } from "@/lib/googleDocs";

/* Parsed HTML is previewed inside a sandboxed frame, so pasted markup cannot run scripts. */
const frameDoc = (body: string) =>
  `<!doctype html><meta charset="utf-8"><style>body{font-family:sans-serif;font-size:13px;line-height:1.5;padding:8px;color:#222}h1{font-size:20px}h2{font-size:16px}h3{font-size:14px}table{border-collapse:collapse}td{border:1px solid #ccc;padding:2px 6px}.m{color:#666}</style>${body}`;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function previewHtml(d: ImportedDoc): string {
  const meta = [
    ["Slug", d.slug], ["Category", d.category], ["Author", d.author], ["Excerpt", d.excerpt],
    ["Meta title", d.seoTitle], ["Meta description", d.seoDescription],
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `<div class="m">${k}: ${esc(v)}</div>`)
    .join("");
  const sections = d.sections
    .map((s) => `<h2>${esc(s.heading)}</h2>${s.text}${s.subsections.map((x) => `<h3>${esc(x.subheading)}</h3>${x.text}`).join("")}`)
    .join("");
  const faqs = d.faqs.length
    ? `<h2>FAQs (${d.faqs.length})</h2>${d.faqs.map((f) => `<h3>${esc(f.question)}</h3>${f.answer}`).join("")}`
    : "";
  return `<h1>${esc(d.title || "(no title found)")}</h1>${meta}${d.intro}${sections}${faqs}`;
}

export default function GoogleDocsImport({
  onPopulate,
  onClose,
}: {
  onPopulate: (doc: ImportedDoc) => void;
  onClose: () => void;
}) {
  const [source, setSource] = useState("");
  const parsed = useMemo(() => (source.trim() ? parseGoogleDoc(source) : null), [source]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Paste from Google Docs">
      <div className="w-full max-w-5xl max-h-full overflow-y-auto bg-stone-50 rounded-lg p-5 flex flex-col gap-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black uppercase" style={{ fontFamily: "var(--font-headline)" }}>Paste from Google Docs</h2>
            <p className="text-sm opacity-70">
              In Google Docs choose File &gt; Download &gt; Web Page, unzip it, open the .html file in a text editor, then copy all and paste below.
            </p>
          </div>
          <button type="button" className={buttonClass} onClick={onClose}>Close</button>
        </div>

        <details className="border border-stone-200 rounded bg-white p-3">
          <summary className="cursor-pointer text-sm font-bold">Mapping rules</summary>
          <table className="w-full text-left text-xs mt-2">
            <thead>
              <tr><th className="py-1 pr-3">In your document</th><th className="py-1">Becomes</th></tr>
            </thead>
            <tbody>
              {MAPPING_RULES.map(([from, to]) => (
                <tr key={from} className="border-t border-stone-100">
                  <td className="py-1 pr-3 align-top">{from}</td>
                  <td className="py-1 align-top">{to}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold uppercase font-mono">Source HTML</span>
            <textarea className={`${inputClass} h-80 font-mono text-xs`} value={source} onChange={(e) => setSource(e.target.value)} />
          </label>
          <div className="flex flex-col gap-1">
            <span className="text-xs font-bold uppercase font-mono">Preview</span>
            <iframe title="Import preview" sandbox="" className="h-80 w-full bg-white border border-stone-300 rounded" srcDoc={parsed ? frameDoc(previewHtml(parsed)) : ""} />
          </div>
        </div>

        {parsed && (
          <p className="text-sm">
            Found {parsed.sections.length} section(s), {parsed.sections.reduce((n, s) => n + s.subsections.length, 0)} subsection(s) and {parsed.faqs.length} FAQ(s).
            {parsed.skippedImages > 0 && (
              <span className="text-amber-700 font-bold"> {parsed.skippedImages} image(s) were not imported: add them in the editor.</span>
            )}
          </p>
        )}

        <button
          type="button"
          disabled={!parsed}
          onClick={() => parsed && onPopulate(parsed)}
          className="py-3 rounded text-white font-black uppercase disabled:opacity-40"
          style={{ backgroundColor: "var(--color-warning-orange)" }}
        >
          Populate Form
        </button>
      </div>
    </div>
  );
}
