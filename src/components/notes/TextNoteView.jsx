import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { fmtDate } from "@/lib/format";

// Read-only view of a saved text note.
export default function TextNoteView({ note }) {
  const navigate = useNavigate();

  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate("/notes")}
          className="icon-btn"
          aria-label="Back to notes"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <p className="eyebrow-accent">Text note</p>
      </div>

      <article className="card-lux min-w-0 overflow-hidden px-5 py-6">
        <h1 className="h-display break-words text-[27px] leading-[1.1] tracking-[-0.03em] text-ink [overflow-wrap:anywhere]">
          {note.title}
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-2.5 text-[10.5px] text-mu">
          <span>{fmtDate(note.updated_date)}</span>
          {note.passage ? <span className="tag">{note.passage}</span> : null}
        </div>

        <div className="rule my-4" />

        <p className="min-w-0 whitespace-pre-wrap break-words text-[13.5px] leading-[1.75] text-ink [overflow-wrap:anywhere]">
          {note.body || "This note has no text yet."}
        </p>
      </article>
    </div>
  );
}