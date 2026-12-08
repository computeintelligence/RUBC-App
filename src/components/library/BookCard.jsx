import { Link } from "react-router-dom";
import { Bookmark, ScrollText } from "lucide-react";
import BookCover from "@/components/library/BookCover";
import { bookLink, sectionAt } from "@/lib/ccel";
import { ProgressBar } from "@/components/library/ContinueReading";

/** One catalogue card in the Library grid. */
export default function BookCard({ book, progress, saved, onToggleSave }) {
  const link = bookLink(book, progress);
  const section = sectionAt(book, progress?.current_section_index || 0);
  const reading = progress && progress.progress_percent > 0 && progress.progress_percent < 100;

  return (
    <div className="glass group relative overflow-hidden p-3">
      <div className="absolute right-4 top-4 z-10">
        <button
          type="button"
          onClick={() => onToggleSave(book, saved)}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${book.title} from saved books` : `Save ${book.title}`}
          className={`flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur transition-colors ${
            saved
              ? "border-[#ff6600] bg-[#ff6600] text-white"
              : "border-[rgba(28,25,23,0.15)] bg-white/85 text-[#3a332b] hover:border-[#ff6600] hover:text-[#ff6600]"
          }`}
        >
          <Bookmark className={`h-3.5 w-3.5 ${saved ? "fill-current" : ""}`} aria-hidden="true" />
        </button>
      </div>

      <Link {...link} className="block no-underline">
        <div className="mb-3 h-[132px] w-full">
          <BookCover
            src={book.cover_url}
            title={book.title}
            author={book.author}
            category={book.source === "church" ? "Church resource" : book.category}
            className="h-full w-full"
          />
        </div>
        <p className="line-clamp-2 text-[12.5px] font-semibold text-[hsl(var(--foreground))]">
          {book.title}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-mu">{book.author}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="tag">{book.source === "church" ? "Church resource" : book.category}</span>
          {book.is_commentary ? (
            <span className="tag inline-flex items-center gap-1">
              <ScrollText className="h-3 w-3" aria-hidden="true" /> Commentary
            </span>
          ) : null}
          {book.source === "ccel" && !book.content_imported_at ? (
            <span className="tag" title="The text of this book has not been imported yet">
              Text not imported
            </span>
          ) : null}
        </div>
        {reading ? (
          <div className="mt-2.5 flex items-center gap-2">
            <ProgressBar percent={progress.progress_percent} className="flex-1" />
            <span className="flex-none text-[9px] font-semibold text-mu">
              {progress.progress_percent}%
            </span>
          </div>
        ) : section && book.source === "ccel" ? (
          <p className="mt-2 truncate text-[9.5px] uppercase tracking-[0.12em] text-mu">
            {section.title}
          </p>
        ) : null}
      </Link>
    </div>
  );
}
