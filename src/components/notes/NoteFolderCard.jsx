import { Mic, NotebookPen, Pencil, Trash2 } from "lucide-react";
import { fmtClock, fmtDate } from "@/lib/format";

// One saved note as a layered folder card: dark tab on top, coloured body.
export default function NoteFolderCard({ note, variant, onOpen, onEdit, onDelete }) {
  const voice = note.type === "voice";
  const Icon = voice ? Mic : NotebookPen;

  return (
    <article className={`folder-card ${variant}`}>
      <div className="folder-tab">
        <span>{voice ? "Voice note" : "Text note"}</span>
        <span className="ml-auto">{fmtDate(note.updated_date)}</span>
      </div>

      <div className="folder-body">
        <button
          type="button"
          onClick={() => onOpen(note)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span className="folder-icon">
            <Icon className="h-[15px] w-[15px]" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="folder-title block truncate">{note.title}</span>
            <span className="folder-sub block truncate">
              {voice
                ? `Recording · ${fmtClock(note.duration_s || 0)}`
                : note.passage || note.body || "No text yet"}
            </span>
          </span>
        </button>

        <div className="flex flex-none items-center gap-1.5">
          {!voice ? (
            <button
              type="button"
              onClick={() => onEdit(note)}
              aria-label={`Edit ${note.title}`}
              className="folder-icon transition-transform hover:scale-105"
            >
              <Pencil className="h-[14px] w-[14px]" aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => onDelete(note)}
            aria-label={`Delete ${note.title}`}
            className="folder-icon transition-transform hover:scale-105"
          >
            <Trash2 className="h-[14px] w-[14px]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}