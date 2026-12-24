"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import BlogEditor, { emptyForm, mergeImport } from "./_components/BlogEditor";
import GoogleDocsImport from "./_components/GoogleDocsImport";
import { buttonClass, inputClass } from "@/components/admin/ImageField";
import type { Blog, BlogFields } from "@/lib/blogTypes";
import type { ImportedDoc } from "@/lib/googleDocs";

type Editor = { id: string | null };
type Toast = { type: "success" | "error"; message: string };

export default function AdminBlogPage() {
  const router = useRouter();
  const [posts, setPosts] = useState<Blog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [form, setForm] = useState<BlogFields>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [importing, setImporting] = useState(false);
  const [toDelete, setToDelete] = useState<Blog | null>(null);
  const [busyId, setBusyId] = useState("");
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const notify = useCallback((type: Toast["type"], message: string) => {
    clearTimeout(toastTimer.current);
    setToast({ type, message });
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  /** fetch wrapper: an expired session logs out, other failures throw a readable message. */
  const api = useCallback(
    async <T,>(url: string, init?: RequestInit): Promise<T> => {
      const res = await fetch(url, init);
      if (res.status === 401) {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/admin/login");
        throw new Error("Your session expired. Please sign in again.");
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || `Request failed (HTTP ${res.status})`);
      return data as T;
    },
    [router]
  );

  const json = (method: string, body: unknown): RequestInit => ({
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const load = useCallback(async () => {
    try {
      setPosts(await api<Blog[]>("/api/admin/blog"));
    } catch (err) {
      notify("error", (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [api, notify]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request resolves
    load();
  }, [load]);

  const openNew = () => {
    setForm(emptyForm());
    setFormError("");
    setEditor({ id: null });
  };

  const openEdit = async (id: string) => {
    setBusyId(id);
    try {
      const post = await api<Blog>(`/api/admin/blog/${id}`);
      const { _id, publishDate: _p, createdAt: _c, updatedAt: _u, ...fields } = post;
      setForm(fields);
      setFormError("");
      setEditor({ id: _id });
    } catch (err) {
      notify("error", (err as Error).message);
    } finally {
      setBusyId("");
    }
  };

  const save = async () => {
    if (!editor) return;
    setSaving(true);
    setFormError("");
    try {
      await api(
        editor.id ? `/api/admin/blog/${editor.id}` : "/api/admin/blog",
        json(editor.id ? "PATCH" : "POST", form)
      );
      setEditor(null);
      notify("success", form.isActive ? "Post saved and published" : "Draft saved");
      await load();
    } catch (err) {
      setFormError((err as Error).message);
      notify("error", (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (post: Blog) => {
    setBusyId(post._id);
    try {
      const saved = await api<Blog>(`/api/admin/blog/${post._id}`, json("PATCH", { isActive: !post.isActive }));
      setPosts((list) => list.map((p) => (p._id === post._id ? saved : p)));
      notify("success", saved.isActive ? "Post published" : "Post moved to draft");
    } catch (err) {
      notify("error", (err as Error).message);
    } finally {
      setBusyId("");
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    setBusyId(toDelete._id);
    try {
      await api(`/api/admin/blog/${toDelete._id}`, { method: "DELETE" });
      setPosts((list) => list.filter((p) => p._id !== toDelete._id));
      notify("success", "Post deleted");
      setToDelete(null);
    } catch (err) {
      notify("error", (err as Error).message);
    } finally {
      setBusyId("");
    }
  };

  const populate = (doc: ImportedDoc) => {
    if (editor) {
      setForm((f) => mergeImport(f, doc));
    } else {
      setForm(mergeImport(emptyForm(), doc));
      setFormError("");
      setEditor({ id: null });
    }
    setImporting(false);
    notify("success", "Form populated from your document");
  };

  const categories = [...new Set(posts.map((p) => p.category))].sort();
  const query = search.trim().toLowerCase();
  const visible = posts.filter(
    (p) =>
      (!query || p.title.toLowerCase().includes(query) || p.slug.includes(query)) &&
      (!category || p.category === category) &&
      (!status || p.isActive === (status === "published"))
  );
  const published = posts.filter((p) => p.isActive).length;

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-wrap justify-between items-start gap-4 mb-6">
        <div>
          <h1 className="text-4xl font-black uppercase" style={{ fontFamily: "var(--font-headline)", color: "var(--color-primary)" }}>
            Blogs
          </h1>
          <p className="text-sm opacity-70">
            {posts.length} total · {published} published · {posts.length - published} draft
          </p>
        </div>
        <div className="flex gap-2">
          <button className={buttonClass} onClick={() => setImporting(true)}>Paste from Google Docs</button>
          <button className="px-4 py-2 rounded text-white text-xs font-black uppercase" style={{ backgroundColor: "var(--color-warning-orange)" }} onClick={openNew}>
            New Blog Post
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <input aria-label="Search by title or slug" placeholder="Search by title or slug" className={`${inputClass} flex-1 min-w-48`} value={search} onChange={(e) => setSearch(e.target.value)} />
        <select aria-label="Filter by category" className={`${inputClass} !w-auto`} value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Filter by status" className={`${inputClass} !w-auto`} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
      </div>

      <div className="border border-stone-200 rounded-lg bg-white overflow-x-auto">
        {loading ? (
          <p className="p-6 text-sm font-bold">Loading posts…</p>
        ) : visible.length === 0 ? (
          <p className="p-6 text-sm opacity-70">{posts.length ? "No posts match your filters." : "No posts yet."}</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase font-mono text-stone-500">
              <tr className="border-b">
                <th className="p-3">Title</th>
                <th className="p-3">Category</th>
                <th className="p-3">Author</th>
                <th className="p-3">Published</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => (
                <tr key={p._id} className="border-b last:border-0">
                  <td className="p-3">
                    <div className="font-bold">{p.title}</div>
                    <div className="text-xs font-mono opacity-60">/blog/{p.slug}</div>
                  </td>
                  <td className="p-3">{p.category}</td>
                  <td className="p-3">{p.author}</td>
                  <td className="p-3">
                    <button
                      role="switch"
                      aria-checked={p.isActive}
                      aria-label={`Published: ${p.title}`}
                      disabled={busyId === p._id}
                      onClick={() => togglePublish(p)}
                      className={`relative w-11 h-6 rounded-full transition-colors disabled:opacity-50 ${p.isActive ? "bg-green-600" : "bg-stone-300"}`}
                    >
                      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${p.isActive ? "translate-x-5" : ""}`} />
                    </button>
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      {p.isActive && (
                        <a className={buttonClass} href={`/blog/${p.slug}`} target="_blank" rel="noopener noreferrer">View</a>
                      )}
                      <button className={buttonClass} disabled={busyId === p._id} onClick={() => openEdit(p._id)}>Edit</button>
                      <button className={`${buttonClass} text-red-700`} onClick={() => setToDelete(p)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editor && (
        <BlogEditor
          key={editor.id ?? "new"}
          form={form}
          setForm={setForm}
          isNew={!editor.id}
          saving={saving}
          error={formError}
          categories={categories}
          onSave={save}
          onClose={() => setEditor(null)}
          onImport={() => setImporting(true)}
          onError={(m) => notify("error", m)}
        />
      )}
      {importing && <GoogleDocsImport onPopulate={populate} onClose={() => setImporting(false)} />}

      {toDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="alertdialog" aria-modal="true" aria-label="Confirm delete">
          <div className="bg-white rounded-lg p-6 max-w-sm w-full flex flex-col gap-4">
            <p>Delete <strong>{toDelete.title}</strong>? This cannot be undone.</p>
            <div className="flex justify-end gap-2">
              <button className={buttonClass} onClick={() => setToDelete(null)}>Cancel</button>
              <button className="px-4 py-2 rounded bg-red-700 text-white text-xs font-bold uppercase disabled:opacity-50" disabled={busyId === toDelete._id} onClick={remove}>
                {busyId === toDelete._id ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div role="status" className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] px-4 py-3 rounded shadow-lg text-sm font-bold text-white ${toast.type === "success" ? "bg-green-700" : "bg-red-700"}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
