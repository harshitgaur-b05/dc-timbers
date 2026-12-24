"use client";
import { useEffect, useState } from "react";
import ImageField, { buttonClass, inputClass } from "@/components/admin/ImageField";
import {
  BlogBlock,
  BlogFields,
  BlogSection,
  BlogSubsection,
  emptyImage,
  emptySection,
  emptySubsection,
  slugify,
  trimWords,
} from "@/lib/blogTypes";
import type { ImportedDoc } from "@/lib/googleDocs";
import { SITE } from "@/lib/site";

export const emptyForm = (): BlogFields => ({
  title: "",
  slug: "",
  intro: "",
  excerpt: "",
  category: "",
  tags: [],
  author: SITE.defaultAuthor,
  heroImage: emptyImage(),
  sections: [],
  faqs: [],
  seoTitle: "",
  seoDescription: "",
  isActive: false,
  priority: 0,
});

/** Fills empty fields from an import and appends its sections and FAQs. */
export function mergeImport(form: BlogFields, doc: ImportedDoc): BlogFields {
  return {
    ...form,
    title: form.title || doc.title,
    slug: form.slug || slugify(doc.slug),
    category: form.category || doc.category,
    author: form.author && form.author !== SITE.defaultAuthor ? form.author : doc.author || SITE.defaultAuthor,
    intro: form.intro || doc.intro,
    excerpt: form.excerpt || trimWords(doc.excerpt, 30),
    seoTitle: form.seoTitle || doc.seoTitle,
    seoDescription: form.seoDescription || doc.seoDescription,
    sections: [...form.sections, ...doc.sections],
    faqs: [...form.faqs, ...doc.faqs],
  };
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="bg-white border border-stone-200 rounded-lg p-4 flex flex-col gap-3">
      <legend className="px-2 text-sm font-black uppercase" style={{ fontFamily: "var(--font-headline)" }}>
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-bold uppercase font-mono">{label}</span>
      {children}
    </label>
  );
}

function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

function MoveButtons({ index, count, onMove, onRemove, what }: {
  index: number;
  count: number;
  onMove: (to: number) => void;
  onRemove: () => void;
  what: string;
}) {
  return (
    <div className="flex gap-1 shrink-0">
      <button type="button" className={buttonClass} disabled={index === 0} onClick={() => onMove(index - 1)} aria-label={`Move ${what} up`}>↑</button>
      <button type="button" className={buttonClass} disabled={index === count - 1} onClick={() => onMove(index + 1)} aria-label={`Move ${what} down`}>↓</button>
      <button type="button" className={`${buttonClass} text-red-700`} onClick={onRemove}>Remove</button>
    </div>
  );
}

/** Text, bullets and image: shared by sections and subsections. */
function BlockFields({ value, onChange, onError }: {
  value: BlogBlock;
  onChange: (patch: Partial<BlogBlock>) => void;
  onError: (message: string) => void;
}) {
  return (
    <>
      <Field label="Text (HTML or plain text)">
        <textarea rows={5} className={`${inputClass} font-mono`} value={value.text} onChange={(e) => onChange({ text: e.target.value })} />
      </Field>
      <Field label="Bullets (one per line)">
        <textarea rows={3} className={inputClass} value={value.listItems.join("\n")} onChange={(e) => onChange({ listItems: e.target.value.split("\n") })} />
      </Field>
      <ImageField label="Image" value={value.image} onChange={(image) => onChange({ image })} onError={onError} />
    </>
  );
}

export default function BlogEditor({
  form,
  setForm,
  isNew,
  saving,
  error,
  categories,
  onSave,
  onClose,
  onImport,
  onError,
}: {
  form: BlogFields;
  setForm: React.Dispatch<React.SetStateAction<BlogFields>>;
  isNew: boolean;
  saving: boolean;
  error: string;
  categories: string[];
  onSave: () => void;
  onClose: () => void;
  onImport: () => void;
  onError: (message: string) => void;
}) {
  const [shown, setShown] = useState(false);
  // For new posts the slug follows the title until the slug is edited by hand.
  const [slugEdited, setSlugEdited] = useState(!isNew);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const set = <K extends keyof BlogFields>(key: K, value: BlogFields[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const patchSection = (i: number, patch: Partial<BlogSection>) =>
    setForm((f) => ({ ...f, sections: f.sections.map((s, n) => (n === i ? { ...s, ...patch } : s)) }));
  const setSubs = (i: number, change: (subs: BlogSubsection[]) => BlogSubsection[]) =>
    setForm((f) => ({
      ...f,
      sections: f.sections.map((s, n) => (n === i ? { ...s, subsections: change(s.subsections) } : s)),
    }));
  const patchFaq = (i: number, patch: Partial<BlogFields["faqs"][number]>) =>
    setForm((f) => ({ ...f, faqs: f.faqs.map((q, n) => (n === i ? { ...q, ...patch } : q)) }));

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/50" role="dialog" aria-modal="true" aria-label={isNew ? "New blog post" : "Edit blog post"}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave();
        }}
        className={`w-full max-w-3xl h-full flex flex-col bg-stone-50 shadow-2xl transition-transform duration-300 ${shown ? "translate-x-0" : "translate-x-full"}`}
      >
        <header className="flex items-center justify-between gap-3 px-5 py-4 border-b bg-white">
          <h2 className="text-2xl font-black uppercase" style={{ fontFamily: "var(--font-headline)" }}>
            {isNew ? "New Blog Post" : "Edit Blog Post"}
          </h2>
          <div className="flex gap-2">
            <button type="button" className={buttonClass} onClick={onImport}>Paste from Google Docs</button>
            <button type="button" className={buttonClass} onClick={onClose}>Close</button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-5">
          <Block title="1. Basics">
            <Field label="Title *">
              <input
                required
                className={inputClass}
                value={form.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setForm((f) => ({ ...f, title, slug: slugEdited ? f.slug : slugify(title) }));
                }}
              />
            </Field>
            <Field label="Slug (generated from the title if empty)">
              <input
                className={`${inputClass} font-mono`}
                value={form.slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  set("slug", e.target.value);
                }}
              />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Category *">
                <input required list="blog-categories" className={inputClass} value={form.category} onChange={(e) => set("category", e.target.value)} />
                <datalist id="blog-categories">
                  {categories.map((c) => <option key={c} value={c} />)}
                </datalist>
              </Field>
              <Field label="Author">
                <input className={inputClass} value={form.author} onChange={(e) => set("author", e.target.value)} />
              </Field>
            </div>
            <Field label="Tags (comma separated)">
              <input className={inputClass} value={form.tags.join(",")} onChange={(e) => set("tags", e.target.value.split(","))} />
            </Field>
            <Field label="Intro (HTML or plain text)">
              <textarea rows={4} className={inputClass} value={form.intro} onChange={(e) => set("intro", e.target.value)} />
            </Field>
            <Field label="Card excerpt">
              <textarea rows={2} className={inputClass} value={form.excerpt} onChange={(e) => set("excerpt", e.target.value)} />
            </Field>
          </Block>

          <Block title="2. Hero image">
            <ImageField label="Hero image" value={form.heroImage} onChange={(v) => set("heroImage", v)} onError={onError} />
          </Block>

          <Block title="3. Content sections">
            {form.sections.map((section, i) => (
              <div key={i} className="border border-stone-300 rounded p-3 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-xs uppercase font-mono">Section {i + 1}</strong>
                  <MoveButtons
                    what="section"
                    index={i}
                    count={form.sections.length}
                    onMove={(to) => set("sections", move(form.sections, i, to))}
                    onRemove={() => set("sections", form.sections.filter((_, n) => n !== i))}
                  />
                </div>
                <Field label="Heading (H2)">
                  <input className={inputClass} value={section.heading} onChange={(e) => patchSection(i, { heading: e.target.value })} />
                </Field>
                <BlockFields value={section} onChange={(p) => patchSection(i, p)} onError={onError} />

                {section.subsections.map((sub, j) => (
                  <div key={j} className="ml-4 border-l-4 border-amber-300 pl-3 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-xs uppercase font-mono">Subsection {j + 1}</strong>
                      <MoveButtons
                        what="subsection"
                        index={j}
                        count={section.subsections.length}
                        onMove={(to) => setSubs(i, (s) => move(s, j, to))}
                        onRemove={() => setSubs(i, (s) => s.filter((_, n) => n !== j))}
                      />
                    </div>
                    <Field label="Subheading (H3)">
                      <input
                        className={inputClass}
                        value={sub.subheading}
                        onChange={(e) => setSubs(i, (s) => s.map((x, n) => (n === j ? { ...x, subheading: e.target.value } : x)))}
                      />
                    </Field>
                    <BlockFields value={sub} onChange={(p) => setSubs(i, (s) => s.map((x, n) => (n === j ? { ...x, ...p } : x)))} onError={onError} />
                  </div>
                ))}
                <button type="button" className={`${buttonClass} self-start`} onClick={() => setSubs(i, (s) => [...s, emptySubsection()])}>+ Subsection</button>
              </div>
            ))}
            <button type="button" className={`${buttonClass} self-start`} onClick={() => set("sections", [...form.sections, emptySection()])}>+ Section</button>
          </Block>

          <Block title="4. FAQs">
            {form.faqs.map((faq, i) => (
              <div key={i} className="border border-stone-300 rounded p-3 flex flex-col gap-2">
                <Field label={`Question ${i + 1}`}>
                  <input className={inputClass} value={faq.question} onChange={(e) => patchFaq(i, { question: e.target.value })} />
                </Field>
                <Field label="Answer">
                  <textarea rows={3} className={inputClass} value={faq.answer} onChange={(e) => patchFaq(i, { answer: e.target.value })} />
                </Field>
                <button type="button" className={`${buttonClass} self-start text-red-700`} onClick={() => set("faqs", form.faqs.filter((_, n) => n !== i))}>Remove FAQ</button>
              </div>
            ))}
            <button type="button" className={`${buttonClass} self-start`} onClick={() => set("faqs", [...form.faqs, { question: "", answer: "" }])}>+ FAQ</button>
          </Block>

          <Block title="5. SEO and settings">
            <Field label="Meta title">
              <input className={inputClass} value={form.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} />
            </Field>
            <Field label="Meta description">
              <textarea rows={2} className={inputClass} value={form.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} />
            </Field>
            <Field label="Priority (higher shows first)">
              <input type="number" className={inputClass} value={form.priority} onChange={(e) => set("priority", Number(e.target.value))} />
            </Field>
            <label className="flex items-center gap-2 text-sm font-bold">
              <input type="checkbox" className="w-5 h-5" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} />
              Published
            </label>
          </Block>
        </div>

        <footer className="px-5 py-4 border-t bg-white flex flex-col gap-2">
          {error && <p role="alert" className="text-sm font-bold text-red-700">{error}</p>}
          <button type="submit" disabled={saving} className="py-3 rounded text-white font-black uppercase disabled:opacity-50" style={{ backgroundColor: "var(--color-warning-orange)" }}>
            {saving ? "Saving…" : form.isActive ? "Save and publish" : "Save draft"}
          </button>
        </footer>
      </form>
    </div>
  );
}
