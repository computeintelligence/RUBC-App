import { useEffect, useState } from "react";
import {Link} from "react-router-dom";
import { useParams } from "react-router-dom";
import { ArrowLeft, Bookmark, BookOpen, Download } from "lucide-react";
import { toast } from "sonner";
import EmptyState from "@/components/shell/EmptyState";
import BookCover from "@/components/library/BookCover";
import ResourcePreview from "@/components/library/ResourcePreview";
import { supabase } from "@/lib/supabase";
import { getReadingProgress, saveReadingProgress } from "@/lib/readingProgress";

export default LibraryReader;

function LibraryReader() {
  const { itemId } = useParams();
  const [item, setItem] = useState(null);
  const [state, setState] = useState("loading");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let alive = true;
    setState("loading");

    (async () => {
      const { data, error } = await supabase
        .from("ccel_library_books")
        .select("*")
        .eq("id", itemId)
        .eq("source", "church")
        .maybeSingle();

      if (!alive) return;
      if (error) {
        setState("error");
        return;
      }
      if (!data) {
        setState("missing");
        return;
      }
      setItem(data);
      setState("ready");

      // Opening a church resource records it in the member's reading list.
      try {
        const progress = await getReadingProgress(supabase, itemId);
        if (!alive) return;
        setSaved(!!progress?.is_bookmarked);
        await saveReadingProgress(supabase, itemId, {
          current_section_index: 0,
          progress_percent: progress?.progress_percent || 1,
        });
      } catch {
        // Tracking is optional; the document still opens.
      }
    })();

    return () => {
      alive = false;
    };
  }, [itemId]);

  const onBookmark = async () => {
    if (!item) return;
    const next = !saved;
    setSaved(next);
    try {
      await saveReadingProgress(supabase, item.id, { is_bookmarked: next });
      toast(next ? "Saved to your reading list" : "Removed from saved books");
    } catch {
      setSaved(!next);
      toast("Couldn’t update your saved books.");
    }
  };

  if (state === "loading") {
    return <div className="glass h-[320px] animate-pulse" aria-label="Loading book" />;
  }

  if (state !== "ready") {
    return (
      <EmptyState
        icon={BookOpen}
        title={state === "missing" ? "This book isn’t available" : "We couldn’t open this book"}
        hint={
          state === "missing"
            ? "It may have been removed by the church office."
            : "Check your connection and try again."
        }
        action={
          <Link to="/library" className="pill-btn mt-2">
            Back to the library
          </Link>
        }
      />
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <Link to="/library" className="icon-btn no-underline" aria-label="Back to the library">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[10px] uppercase tracking-[0.18em] text-mu">
            {item.category || "Library"}
          </p>
          <h1 className="gold-title h-display truncate text-[26px] leading-tight">{item.title}</h1>
          <p className="truncate text-[11.5px] text-mu">{item.author || "Rise-Up Bible Church"}</p>
        </div>
        <BookCover
          src={item.cover_url}
          title={item.title}
          author={item.author}
          category={item.category}
          className="hidden h-[64px] w-[45px] flex-none sm:block"
        />
        <button
          type="button"
          onClick={onBookmark}
          aria-pressed={saved}
          aria-label={saved ? "Remove from saved books" : "Save this book"}
          className={`flex h-10 w-10 flex-none items-center justify-center rounded-full border transition-colors ${
            saved
              ? "border-[#ff6600] bg-[#ff6600] text-white"
              : "border-[var(--line)] text-[var(--brand)] hover:border-[var(--brand)]"
          }`}
        >
          <Bookmark className={`h-4 w-4 ${saved ? "fill-current" : ""}`} aria-hidden="true" />
        </button>
      </div>

      <div className="ivory-page">
        <div className="mb-4 flex items-center justify-between">
          <span className="tag !bg-[rgba(168,112,29,0.12)] !text-[var(--ivory-accent)]">
            {item.category || "Study Guide"}
          </span>
          {item.file_url ? (
            <a
              href={item.file_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-full border border-[rgba(143,91,23,0.28)] px-4 py-2 text-[11.5px] font-semibold text-[var(--ivory-accent)] no-underline"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download
            </a>
          ) : null}
        </div>
        {item.description ? (
          <p className="mb-4 font-serifd text-[15px] leading-[1.7] text-[#5c4f40]">
            {item.description}
          </p>
        ) : null}
        {item.file_url ? (
          <ResourcePreview url={item.file_url} title={item.title} />
        ) : (
          <p className="rounded-[14px] border border-dashed border-[rgba(143,91,23,0.28)] px-4 py-3 text-[12px] text-[#7d6c56]">
            No file has been attached to this title yet — the church office can upload the PDF in
            the Library admin.
          </p>
        )}
      </div>
    </div>
  );
}
