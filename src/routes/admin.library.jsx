import { useEffect, useState } from "react";
import { BookOpen, Check, Plus, Star, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import PageTitle from "@/components/shell/PageTitle";
import EmptyState from "@/components/shell/EmptyState";
import Drawer from "@/components/admin/Drawer";
import { supabase } from "@/lib/supabase";

export default AdminLibrary;

const CATEGORIES = ["Study Guide", "Books", "Commentaries", "Devotionals"];
const BLANK = {
  title: "",
  author: "",
  category: "Study Guide",
  description: "",
  file_url: "",
  cover_url: "",
  is_featured: false,
};

async function uploadToLibrary(file) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) throw new Error("Sign in to upload files.");
  const safeName = String(file.name || "file").replace(/[^a-zA-Z0-9._-]/g, "-");
  const path = `${auth.user.id}/${Date.now()}-${safeName}`;
  const { error } = await supabase.storage.from("library-files").upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) throw error;
  const { data } = supabase.storage.from("library-files").getPublicUrl(path);
  return data.publicUrl;
}

function AdminLibrary() {
  const [items, setItems] = useState([]);
  const [state, setState] = useState("loading");
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [editingId, setEditingId] = useState(null);
  const [uploading, setUploading] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setError(null);
    const { data, error: loadError } = await supabase
      .from("ccel_library_books")
      .select("*")
      .eq("source", "church")
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false });
    if (loadError) {
      setError(loadError.message);
      setState("error");
      return;
    }
    setItems(data || []);
    setState("ready");
  };

  useEffect(() => {
    load();
  }, []);

  const uploadFile = async (file, field, label) => {
    if (!file) return;
    setUploading(label);
    try {
      const url = await uploadToLibrary(file);
      setForm((current) => ({ ...current, [field]: url }));
      toast(`${label} uploaded`);
    } catch {
      toast(`The ${label.toLowerCase()} couldn’t be uploaded.`);
    } finally {
      setUploading("");
    }
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast("Add a title first.");
      return;
    }
    if (!form.file_url) {
      toast("Upload the book file first.");
      return;
    }
    setBusy(true);
    const payload = {
      ...form,
      source: "church",
      title: form.title.trim(),
      author: form.author.trim() || "Rise-Up Bible Church",
      category: form.category.trim() || "Study Guide",
    };
    const { error: saveError } = editingId
      ? await supabase
          .from("ccel_library_books")
          .update(payload)
          .eq("id", editingId)
          .eq("source", "church")
      : await supabase.from("ccel_library_books").insert({ ...payload, sections: [] });

    if (saveError) {
      toast("The book couldn’t be saved.");
      setBusy(false);
      return;
    }
    toast(editingId ? "Book updated" : "Published to the member library");
    setOpen(false);
    setForm(BLANK);
    setEditingId(null);
    setBusy(false);
    load();
  };

  const toggleFeatured = async (item) => {
    const { error: featureError } = await supabase
      .from("ccel_library_books")
      .update({ is_featured: !item.is_featured })
      .eq("id", item.id)
      .eq("source", "church");
    if (featureError) {
      toast("Couldn’t change that book.");
      return;
    }
    toast(item.is_featured ? "Removed from the home feature" : "Featured on the member home");
    load();
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete “${item.title}”?`)) return;
    const { error: deleteError } = await supabase
      .from("ccel_library_books")
      .delete()
      .eq("id", item.id)
      .eq("source", "church");
    if (deleteError) {
      toast("Couldn’t delete that book.");
      return;
    }
    toast("Book deleted");
    load();
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setForm({
      title: item.title || "",
      author: item.author || "",
      category: item.category || "Study Guide",
      description: item.description || "",
      file_url: item.file_url || "",
      cover_url: item.cover_url || "",
      is_featured: !!item.is_featured,
    });
    setOpen(true);
  };

  return (
    <div>
      <PageTitle
        eyebrow="Church office"
        title="Library"
        subtitle="Uploads appear in the members’ library"
        actions={
          <button
            type="button"
            onClick={() => {
              setForm(BLANK);
              setEditingId(null);
              setOpen(true);
            }}
            className="pill-btn !border-gold !text-gold"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Add book
          </button>
        }
      />

      {state === "loading" ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[72px] animate-pulse rounded-[22px] bg-[rgba(25,21,16,0.05)]" />
          ))}
        </div>
      ) : state === "error" ? (
        <EmptyState
          icon={BookOpen}
          title="The library didn’t load"
          hint={error}
          action={
            <button type="button" className="pill-btn mt-2" onClick={load}>
              Try again
            </button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No books yet"
          hint="Upload the first study guide, commentary or devotional for the church family."
          action={
            <button type="button" className="pill-btn mt-2" onClick={() => setOpen(true)}>
              Add book
            </button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <div key={item.id} className="glass-row">
              <span className="h-12 w-9 flex-none overflow-hidden rounded-[8px] bg-gradient-to-br from-[#e0ad55] to-[#5e3210]">
                {item.cover_url ? <img src={item.cover_url} alt="" className="h-full w-full object-contain" /> : null}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-semibold text-[hsl(var(--foreground))]">{item.title}</p>
                <p className="truncate text-[11px] text-mu">
                  {item.author || "No author"} · {item.category || "Study Guide"}
                </p>
              </div>
              {item.is_featured ? <span className="tag">Featured</span> : null}
              <button
                type="button"
                onClick={() => startEdit(item)}
                className="icon-btn h-9 w-9"
                aria-label={`Edit ${item.title}`}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => toggleFeatured(item)}
                className="icon-btn h-9 w-9"
                aria-label={item.is_featured ? `Unfeature ${item.title}` : `Feature ${item.title}`}
              >
                <Star className={`h-3.5 w-3.5 ${item.is_featured ? "fill-current text-gold" : ""}`} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => remove(item)}
                className="icon-btn h-9 w-9"
                aria-label={`Delete ${item.title}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      <Drawer open={open} onClose={() => setOpen(false)} title={editingId ? "Edit book" : "Add a book"}>
        <form onSubmit={save} className="space-y-3">
          <div>
            <label htmlFor="lib-title" className="mb-1.5 block text-[11px] text-mu">
              Title
            </label>
            <input
              id="lib-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="ph-input"
              required
            />
          </div>
          <div>
            <label htmlFor="lib-author" className="mb-1.5 block text-[11px] text-mu">
              Author
            </label>
            <input
              id="lib-author"
              value={form.author}
              onChange={(e) => setForm({ ...form, author: e.target.value })}
              className="ph-input"
            />
          </div>
          <div>
            <label htmlFor="lib-category" className="mb-1.5 block text-[11px] text-mu">
              Category
            </label>
            <input
              id="lib-category"
              list="lib-categories"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="ph-input"
            />
            <datalist id="lib-categories">
              {CATEGORIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="lib-description" className="mb-1.5 block text-[11px] text-mu">
              Description
            </label>
            <textarea
              id="lib-description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
              className="ph-input resize-y"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] text-mu">Book file (PDF or text)</span>
            <label className="pill-btn w-full cursor-pointer">
              <Upload className="h-4 w-4" aria-hidden="true" />
              {uploading === "Book file" ? "Uploading…" : form.file_url ? "Replace file" : "Upload a file"}
              <input
                type="file"
                accept=".pdf,.txt,.epub,.docx,.doc"
                className="hidden"
                onChange={(e) => uploadFile(e.target.files?.[0], "file_url", "Book file")}
              />
            </label>
            {form.file_url ? <p className="mt-1 truncate text-[10.5px] text-mu">{form.file_url}</p> : null}
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] text-mu">Cover image (optional)</span>
            <label className="pill-btn w-full cursor-pointer">
              <Upload className="h-4 w-4" aria-hidden="true" />
              {uploading === "Cover image" ? "Uploading…" : form.cover_url ? "Replace cover" : "Upload a cover"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => uploadFile(e.target.files?.[0], "cover_url", "Cover image")}
              />
            </label>
          </div>

          <label className="flex items-center gap-3 rounded-[16px] border border-[var(--ln)] px-3 py-2.5">
            <input
              type="checkbox"
              checked={form.is_featured}
              onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
              className="h-4 w-4 accent-[#e0ad55]"
            />
            <span className="text-[12px] text-[hsl(var(--foreground))]">Feature on the member home</span>
          </label>

          <button type="submit" disabled={busy || !!uploading} className="btn-primary">
            {busy ? "Saving…" : editingId ? "Save changes" : "Publish book"}
          </button>
          <p className="text-[10.5px] leading-relaxed text-mu">
            Files are stored publicly in the library-files bucket so members can open them from the
            library.
          </p>
        </form>
      </Drawer>
    </div>
  );
}
