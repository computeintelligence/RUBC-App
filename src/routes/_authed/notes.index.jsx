import { useState } from "react";
import {useNavigate} from "react-router-dom";
import { Mic, NotebookPen, Plus } from "lucide-react";
import { toast } from "sonner";
import PageTitle from "@/components/shell/PageTitle";
import EmptyState from "@/components/shell/EmptyState";
import NoteFolders from "@/components/notes/NoteFolders";
import { supabaseData } from "@/api/supabaseClient";
import { useList } from "@/lib/useList";

export default NotesPage;

const BLANK = { title: "", body: "", passage: "" };

function NotesPage() {
  const navigate = useNavigate();
  const notes = useList("Note", {}, { sort: "-updated_date", realtime: true });
  const [mode, setMode] = useState("text");
  const [form, setForm] = useState(BLANK);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);

  const visibleNotes = notes.items.filter((n) => n.type === mode);

  const saveNote = async (e) => {
    e.preventDefault();
    if (!form.body.trim()) {
      toast("Write something first.");
      return;
    }
    setBusy(true);
    const payload = {
      title: form.title.trim() || form.body.trim().slice(0, 40),
      body: form.body.trim(),
      passage: form.passage.trim(),
      type: "text",
    };
    try {
      if (editingId) {
        await supabaseData.entities.Note.update(editingId, payload);
        toast("Note updated");
      } else {
        await supabaseData.entities.Note.create(payload);
        toast("Note saved");
      }
      setForm(BLANK);
      setEditingId(null);
      notes.reload();
    } catch {
      toast("Couldn’t save that note.");
    } finally {
      setBusy(false);
    }
  };

  const editNote = (note) => {
    setEditingId(note.id);
    setForm({ title: note.title || "", body: note.body || "", passage: note.passage || "" });
    setMode("text");
  };

  const deleteNote = async (note) => {
    if (!window.confirm(`Delete “${note.title}”? This can’t be undone.`)) return;
    try {
      await supabaseData.entities.Note.delete(note.id);
      toast("Note deleted");
      if (editingId === note.id) {
        setEditingId(null);
        setForm(BLANK);
      }
      notes.reload();
    } catch {
      toast("Couldn’t delete that note.");
    }
  };

  const isText = mode === "text";

  return (
    <div>
      <PageTitle eyebrow="Members portal" title="Notes" subtitle="Write it or say it" />

      <div className="mb-4 inline-flex rounded-full border border-[var(--line)] bg-[var(--surface)] p-1">
        {[
          { id: "text", label: "Text note" },
          { id: "voice", label: "Voice note" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setMode(t.id)}
            aria-pressed={mode === t.id}
            className={`rounded-[20px] px-5 py-2 text-[12px] font-semibold transition-colors ${
              mode === t.id ? "bg-ink text-[#faf7ef]" : "text-mu"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="min-w-0">
        {isText ? (
          <form onSubmit={saveNote} className="glass mb-5 space-y-2.5 p-4">
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Note title (optional)"
              aria-label="Note title"
              className="ph-input"
            />

            <textarea
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              rows={4}
              placeholder="Write your note…"
              aria-label="Note body"
              className="ph-input resize-y"
            />

            <input
              value={form.passage}
              onChange={(e) => setForm({ ...form, passage: e.target.value })}
              placeholder="Link a passage (e.g. Psalm 23)"
              aria-label="Linked Bible passage"
              className="ph-input"
            />

            <div className="flex items-center gap-2">
              <button type="submit" disabled={busy} className="btn-primary">
                {busy ? "Saving…" : editingId ? "Save changes" : "Save note"}
              </button>
              {editingId ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm(BLANK);
                  }}
                  className="pill-btn"
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </form>
        ) : (
          <div className="glass mb-5 p-5 text-center">
            <button
              type="button"
              onClick={() => navigate("/notes/record")}
              className="mx-auto flex h-[84px] w-[84px] items-center justify-center rounded-full bg-gradient-to-br from-[#f3d28a] to-[#a9651c] text-[#241504]"
              aria-label="Open the voice recorder"
            >
              <Mic className="h-8 w-8" aria-hidden="true" />
            </button>
            <p className="mt-3 text-[12.5px] font-semibold text-[hsl(var(--foreground))]">
              Record a voice note
            </p>
            <p className="mt-1 text-[11.5px] text-mu">
              Up to 10 minutes, saved privately to your notes.
            </p>
            <button
              type="button"
              onClick={() => navigate("/notes/record")}
              className="pill-btn mt-4"
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> New voice note
            </button>
          </div>
        )}

        <div className="mb-2 flex items-center justify-between">
          <h2 className="sec-title !text-[19px]">{isText ? "Text notes" : "Voice notes"}</h2>
          {notes.loading ? <span className="text-[11px] text-mu">Loading…</span> : null}
        </div>

        {notes.error ? (
          <EmptyState
            icon={NotebookPen}
            title="Your notes didn’t load"
            hint={notes.error}
            action={
              <button type="button" className="pill-btn mt-2" onClick={notes.reload}>
                Try again
              </button>
            }
          />
        ) : visibleNotes.length === 0 && !notes.loading ? (
          <EmptyState
            icon={NotebookPen}
            title={isText ? "No text notes yet" : "No voice notes yet"}
            hint={
              isText
                ? "Write your first note above and keep the Word close."
                : "Record a voice note above — it saves straight to your notes."
            }
          />
        ) : (
          <NoteFolders
            notes={visibleNotes}
            onOpen={(note) => navigate(`/notes/${note.id}`)}
            onEdit={editNote}
            onDelete={deleteNote}
          />
        )}
      </div>
    </div>
  );
}