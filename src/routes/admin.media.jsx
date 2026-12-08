import { useEffect, useState } from "react";
import { Eye, EyeOff, Link2, Plus, Trash2, Upload, Video } from "lucide-react";
import { toast } from "sonner";
import PageTitle from "@/components/shell/PageTitle";
import EmptyState from "@/components/shell/EmptyState";
import Drawer from "@/components/admin/Drawer";
import { supabaseData } from "@/api/supabaseClient";
import { youtubeId, youtubeThumb } from "@/lib/media";

export default AdminMedia;

const BLANK = {
  title: "",
  description: "",
  source: "youtube",
  youtube_url: "",
  file_url: "",
  thumbnail_url: "",
  published: true,
};

function AdminMedia() {
  const [items, setItems] = useState([]);
  const [state, setState] = useState("loading");
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [uploading, setUploading] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setError(null);
    try {
      const result = await supabaseData.entities.MediaItem.list({ sort: "-created_date", limit: 200 });
      setItems(result.items || []);
      setState("ready");
    } catch (err) {
      setError(err?.message || "Could not load media.");
      setState("error");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const upload = async (file, field, label) => {
    if (!file) return;
    setUploading(label);
    try {
      const { file_url } = await supabaseData.integrations.Core.UploadPublicFile({ file });
      setForm((current) => ({ ...current, [field]: file_url }));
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
    if (form.source === "youtube" && !youtubeId(form.youtube_url)) {
      toast("That YouTube link doesn’t look right.", {
        description: "Use a link like https://www.youtube.com/watch?v=…",
      });
      return;
    }
    if (form.source === "upload" && !form.file_url) {
      toast("Upload the video file first.");
      return;
    }
    setBusy(true);
    try {
      await supabaseData.entities.MediaItem.create({
        ...form,
        title: form.title.trim(),
        thumbnail_url:
          form.source === "youtube" ? youtubeThumb(form.youtube_url) : form.thumbnail_url,
      });
      toast(form.published ? "Published to members’ Watch" : "Saved as a draft");
      setForm(BLANK);
      setOpen(false);
      load();
    } catch {
      toast("The video couldn’t be saved.");
    } finally {
      setBusy(false);
    }
  };

  const togglePublish = async (item) => {
    try {
      await supabaseData.entities.MediaItem.update(item.id, { published: !item.published });
      toast(item.published ? "Unpublished" : "Published to Watch", { description: item.title });
      load();
    } catch {
      toast("Couldn’t change that visibility.");
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete “${item.title}”?`)) return;
    try {
      await supabaseData.entities.MediaItem.delete(item.id);
      toast("Video deleted");
      load();
    } catch {
      toast("Couldn’t delete that video.");
    }
  };

  return (
    <div>
      <PageTitle
        eyebrow="Church office"
        title="Media"
        subtitle="Sermons and services for members"
        actions={
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="pill-btn !border-gold !text-gold"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Add video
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
          icon={Video}
          title="Media didn’t load"
          hint={error}
          action={
            <button type="button" className="pill-btn mt-2" onClick={load}>
              Try again
            </button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Video}
          title="No videos yet"
          hint="Add a YouTube link or upload a service — published videos appear in the members’ Watch page."
          action={
            <button type="button" className="pill-btn mt-2" onClick={() => setOpen(true)}>
              Add video
            </button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <div key={item.id} className="glass-row">
              <span className="h-[52px] w-[84px] flex-none overflow-hidden rounded-[10px] bg-gradient-to-br from-[#24211b] to-[#0f0e0c]">
                {item.thumbnail_url ? (
                  <img src={item.thumbnail_url} alt="" className="h-full w-full object-contain" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center">
                    <Video className="h-4 w-4 text-gold" aria-hidden="true" />
                  </span>
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-semibold text-cream">{item.title}</p>
                <p className="truncate text-[11px] text-mu">
                  {item.source === "upload" ? "Uploaded file" : "YouTube"} ·{" "}
                  {item.published ? "Published" : "Draft"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => togglePublish(item)}
                className="icon-btn h-9 w-9"
                aria-label={item.published ? `Unpublish ${item.title}` : `Publish ${item.title}`}
              >
                {item.published ? (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                )}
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

      <Drawer open={open} onClose={() => setOpen(false)} title="Add a video">
        <form onSubmit={save} className="space-y-3">
          <div>
            <label htmlFor="media-title" className="mb-1.5 block text-[11px] text-mu">
              Title
            </label>
            <input
              id="media-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="ph-input"
              required
            />
          </div>
          <div>
            <label htmlFor="media-description" className="mb-1.5 block text-[11px] text-mu">
              Description
            </label>
            <textarea
              id="media-description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
              className="ph-input resize-y"
            />
          </div>

          <div className="flex gap-2">
            {[
              { id: "youtube", label: "YouTube link" },
              { id: "upload", label: "Upload video" },
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                data-on={form.source === option.id}
                onClick={() => setForm({ ...form, source: option.id })}
                className="chip"
                aria-pressed={form.source === option.id}
              >
                {option.label}
              </button>
            ))}
          </div>

          {form.source === "youtube" ? (
            <div>
              <label htmlFor="media-link" className="mb-1.5 block text-[11px] text-mu">
                YouTube link
              </label>
              <input
                id="media-link"
                value={form.youtube_url}
                onChange={(e) => setForm({ ...form, youtube_url: e.target.value })}
                placeholder="https://www.youtube.com/watch?v=…"
                className="ph-input"
              />
              {youtubeId(form.youtube_url) ? (
                <div className="mt-2 flex items-center gap-2 rounded-[14px] border border-[var(--ln)] p-2">
                  <img
                    src={youtubeThumb(form.youtube_url)}
                    alt=""
                    className="h-[54px] w-[96px] rounded-[8px] object-cover"
                  />
                  <span className="flex items-center gap-1.5 text-[11px] text-mu">
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" /> Thumbnail found
                  </span>
                </div>
              ) : (
                <p className="mt-1.5 text-[10.5px] text-mu">
                  Paste a full YouTube link — the thumbnail is fetched automatically.
                </p>
              )}
            </div>
          ) : (
            <>
              <label className="pill-btn w-full cursor-pointer">
                <Upload className="h-4 w-4" aria-hidden="true" />
                {uploading === "Video" ? "Uploading…" : form.file_url ? "Replace video" : "Upload video file"}
                <input
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => upload(e.target.files?.[0], "file_url", "Video")}
                />
              </label>
              {uploading === "Video" ? (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[rgba(25,21,16,0.08)]">
                  <div className="h-full w-2/3 animate-pulse rounded-full bg-gold" />
                </div>
              ) : null}
              {form.file_url ? (
                <p className="truncate text-[10.5px] text-mu">{form.file_url}</p>
              ) : null}
              <label className="pill-btn w-full cursor-pointer">
                <Upload className="h-4 w-4" aria-hidden="true" />
                {form.thumbnail_url ? "Replace thumbnail" : "Upload thumbnail (optional)"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => upload(e.target.files?.[0], "thumbnail_url", "Thumbnail")}
                />
              </label>
            </>
          )}

          <label className="flex items-center gap-3 rounded-[16px] border border-[var(--ln)] px-3 py-2.5">
            <input
              type="checkbox"
              checked={form.published}
              onChange={(e) => setForm({ ...form, published: e.target.checked })}
              className="h-4 w-4 accent-[#e0ad55]"
            />
            <span className="text-[12px] text-cream">Publish to members’ Watch</span>
          </label>

          <button type="submit" disabled={busy || !!uploading} className="btn-primary">
            {busy ? "Saving…" : form.published ? "Publish video" : "Save draft"}
          </button>
          <p className="text-[10.5px] leading-relaxed text-mu">
            Uploaded files are stored publicly so members can stream them. YouTube videos play
            through the privacy-enhanced player.
          </p>
        </form>
      </Drawer>
    </div>
  );
}