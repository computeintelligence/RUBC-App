import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  List,
  Moon,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import EmptyState from "@/components/shell/EmptyState";
import BookCover from "@/components/library/BookCover";
import TableOfContents from "@/components/library/TableOfContents";
import { supabase } from "@/lib/supabase";
import { getReadingProgress, saveReadingProgress } from "@/lib/readingProgress";
import {
  childSections,
  downloadSectionPdf,
  fetchImportedSection,
  fetchImportedWork,
  pruneCachedSections,
  sectionIndexFor,
  sectionProgress,
} from "@/lib/ccel";

export default CcelReader;

const SIZES = { s: 16, m: 18, l: 21 };

const THEMES = {
  cream: {
    page: "#FAF7F2",
    text: "#1C1917",
    muted: "#7c7166",
    border: "rgba(28,25,23,0.12)",
    chrome: "#ffffff",
  },
  charcoal: {
    page: "#1C1917",
    text: "#FAF7F2",
    muted: "#b9b0a4",
    border: "rgba(250,247,242,0.16)",
    chrome: "#141210",
  },
};

function readPref(key, fallback) {
  try {
    return window.localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

// CCEL puts a title page, preface and indexes before the text. Opening a book on
// one of those reads as an empty page, so a fresh open skips them.
const FRONT_MATTER =
  /^(title page|copyright|contents|table of contents|preface|foreword|introduction|introductory|dedication|acknowledg|abbreviations|bibliograph|index|indexes|errata|editor|translator|note on the text|list of)/i;

function isFrontMatter(section) {
  return FRONT_MATTER.test(String(section?.title || "").trim());
}

/** The first section that is the work itself, not its front matter. */
function firstReadableIndex(sections) {
  const index = (sections || []).findIndex((section) => !isFrontMatter(section));
  return index >= 0 ? index : 0;
}

function CcelReader() {
  const { bookId } = useParams();
  const [searchParams] = useSearchParams();
  const search = { section: searchParams.get("section") || undefined };

  const [book, setBook] = useState(null);
  const [toc, setToc] = useState([]);
  const [state, setState] = useState("loading");
  const [error, setError] = useState(null);
  const [sectionIndex, setSectionIndex] = useState(0);
  const [sectionHtml, setSectionHtml] = useState("");
  const [sectionState, setSectionState] = useState("idle");
  const [sectionError, setSectionError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [size, setSize] = useState("m");
  const [theme, setTheme] = useState("cream");
  const [tocOpen, setTocOpen] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    setSize(readPref("rubc-reader-size", "m"));
    setTheme(readPref("rubc-reader-theme", "cream"));
  }, []);

  useEffect(() => {
    let alive = true;
    // A cached error from an earlier version must not keep the book closed.
    pruneCachedSections();
    setState("loading");
    setError(null);
    setBook(null);
    setToc([]);
    setSectionHtml("");

    (async () => {
      const { data, error: loadError } = await supabase
        .from("ccel_library_books")
        .select("*")
        .eq("id", bookId)
        .maybeSingle();

      if (!alive) return;
      if (loadError) {
        setError(loadError.message);
        setState("error");
        return;
      }
      if (!data || data.source !== "ccel") {
        setState("missing");
        return;
      }

      // Chapters are imported into Supabase ahead of time; the reader reads them
      // from the database and never fetches them live from CCEL.
      let sections = [];
      try {
        const imported = await fetchImportedWork(supabase, bookId);
        if (!alive) return;
        if (!imported.sections.length) {
          setBook(data);
          setState("not_imported");
          return;
        }
        sections = imported.sections;
        // A link can point at a section the work lists but whose text has not
        // been imported: keep it so the reader opens the "not imported yet"
        // panel instead of silently landing on a different chapter.
        if (search.section && !sections.some((item) => item.slug === search.section)) {
          const listed = (Array.isArray(data.sections) ? data.sections : []).find(
            (item) => item?.slug === search.section,
          );
          if (listed) {
            sections = [
              ...sections,
              {
                slug: listed.slug,
                title: listed.title || listed.slug,
                order: listed.order ?? sections.length + 1,
              },
            ].sort((a, b) => (a.order || 0) - (b.order || 0));
          }
        }
        setToc(sections);
      } catch (tocError) {
        if (!alive) return;
        setError(tocError?.message || "We couldn’t open this book.");
        setState("error");
        return;
      }

      let progress = null;
      try {
        progress = await getReadingProgress(supabase, bookId);
      } catch {
        // Progress is optional — the book still opens.
      }
      if (!alive) return;

      const savedIndex = progress?.current_section_slug
        ? sections.findIndex((item) => item.slug === progress.current_section_slug)
        : progress?.current_section_index > 0
          ? Number(progress.current_section_index)
          : -1;
      // Progress parked on a title page or preface is where the old reader always
      // started, not a place the member chose: open on the text instead.
      const resumeIndex =
        savedIndex > 0 || (savedIndex === 0 && !isFrontMatter(sections[0])) ? savedIndex : -1;

      const wanted = search.section
        ? sectionIndexFor({ sections }, search.section)
        : resumeIndex >= 0
          ? Math.min(resumeIndex, sections.length - 1)
          : firstReadableIndex(sections);

      // A link can point at the title page or at a section this edition no
      // longer has: open on the work's text rather than an empty front-matter page.
      const landing = isFrontMatter(sections[wanted]) ? firstReadableIndex(sections) : wanted;

      setBook(data);
      setSaved(!!progress?.is_bookmarked);
      setSectionIndex(landing);
      setState("ready");
    })();

    return () => {
      alive = false;
    };
  }, [bookId, search.section]);

  const sections = toc;
  const section = sections.length
    ? sections[Math.min(Math.max(sectionIndex, 0), sections.length - 1)]
    : null;
  const children = childSections(sections, section);

  // Read the open chapter from Supabase, then cache it.
  useEffect(() => {
    if (state !== "ready" || !book || !section) return undefined;
    let alive = true;
    setSectionState("loading");
    setSectionError(null);

    fetchImportedSection(supabase, book, section)
      .then((html) => {
        if (!alive) return;
        setSectionHtml(html);
        setSectionState("ready");
      })
      .catch((err) => {
        if (!alive) return;
        if (err?.code === "NOT_IMPORTED") {
          setSectionHtml("");
          setSectionError(null);
          setSectionState("missing");
          return;
        }
        setSectionError(err?.message || "We couldn’t open this chapter.");
        setSectionState("error");
      });

    return () => {
      alive = false;
    };
  }, [state, book, section, retryKey]);

  // Save the section the reader is on, a moment after they stop turning pages.
  useEffect(() => {
    if (state !== "ready" || !book || !section) return undefined;
    const timer = setTimeout(() => {
      saveReadingProgress(supabase, book.id, {
        current_section_index: sectionIndex,
        current_section_slug: section.slug,
        progress_percent: sectionProgress(sectionIndex, sections.length),
      }).catch(() => {});
    }, 500);
    return () => clearTimeout(timer);
  }, [state, book, section, sectionIndex, sections.length]);

  useEffect(() => {
    if (state === "ready") window.scrollTo({ top: 0, behavior: "smooth" });
  }, [sectionIndex, state]);

  const changeSize = (next) => {
    setSize(next);
    try {
      window.localStorage.setItem("rubc-reader-size", next);
    } catch {
      // Preference only.
    }
  };

  const changeTheme = (next) => {
    setTheme(next);
    try {
      window.localStorage.setItem("rubc-reader-theme", next);
    } catch {
      // Preference only.
    }
  };

  const onBookmark = async () => {
    if (!book) return;
    const next = !saved;
    setSaved(next);
    try {
      await saveReadingProgress(supabase, book.id, { is_bookmarked: next });
      toast(next ? "Saved to your reading list" : "Removed from saved books");
    } catch {
      setSaved(!next);
      toast("Couldn’t update your saved books.");
    }
  };

  const onDownload = () => {
    if (!book || !sectionHtml || !section) return;
    downloadSectionPdf(book, section, sectionHtml);
    toast("PDF saved to your device");
  };

  const palette = THEMES[theme] || THEMES.cream;
  const percent = sectionProgress(sectionIndex, sections.length);

  if (state === "loading") {
    return (
      <div>
        <div className="mb-4 h-[64px] animate-pulse rounded-[18px] bg-[rgba(25,21,16,0.05)]" />
        <div
          className="h-[62vh] animate-pulse rounded-[22px] bg-[rgba(25,21,16,0.05)]"
          aria-label="Opening the book"
        />
      </div>
    );
  }

  if (state === "not_imported") {
    return (
      <EmptyState
        icon={BookOpen}
        title="Chapters haven’t been imported yet"
        hint="The text of this book isn’t in the church library yet. Ask the church office to import it, then open it again."
        action={
          <Link to="/library" className="pill-btn mt-2">
            Back to the library
          </Link>
        }
      />
    );
  }

  if (state !== "ready") {
    return (
      <EmptyState
        icon={BookOpen}
        title={state === "missing" ? "This book isn’t available" : "We couldn’t open this book"}
        hint={
          state === "missing"
            ? "It may have been removed from the library."
            : error || "Check your connection and try again."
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
      <div className="mb-3 flex items-start gap-3">
        <Link to="/library" className="icon-btn no-underline" aria-label="Back to the library">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-[var(--brand)]">
            {book.is_commentary ? "Commentary" : "Christian classic"}
          </p>
          <h1 className="h-display line-clamp-2 text-[22px] leading-tight text-ink lg:text-[26px]">
            {book.title}
          </h1>
          <p className="truncate text-[11.5px] text-mu">{book.author}</p>
        </div>
        <BookCover
          src={book.cover_url}
          title={book.title}
          author={book.author}
          category={book.is_commentary ? "Commentary" : book.category}
          className="hidden h-[74px] w-[52px] flex-none sm:block"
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

      <div
        className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-[16px] border px-2.5 py-2 sm:rounded-full sm:px-3"
        style={{ borderColor: palette.border, background: palette.chrome }}
      >
        <button
          type="button"
          onClick={() => setTocOpen(true)}
          className="flex h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold sm:h-auto sm:py-1.5 sm:text-[10px]"
          style={{ borderColor: palette.border, color: palette.text }}
        >
          <List className="h-3.5 w-3.5" aria-hidden="true" />
          Contents
        </button>

        <span
          className="mx-0.5 hidden h-5 w-px sm:block"
          style={{ background: palette.border }}
          aria-hidden="true"
        />

        <div className="flex items-center gap-1.5">
          <span
            className="text-[9px] font-semibold uppercase tracking-[0.16em]"
            style={{ color: palette.muted }}
          >
            Text
          </span>
          <div className="flex items-center gap-1">
            {Object.keys(SIZES).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => changeSize(key)}
                aria-pressed={size === key}
                aria-label={`Text size ${key.toUpperCase()}`}
                className="flex h-9 w-9 items-center justify-center rounded-full border text-[11px] font-bold transition-colors sm:h-8 sm:w-8"
                style={{
                  borderColor: size === key ? "#ff6600" : palette.border,
                  background: size === key ? "#ff6600" : "transparent",
                  color: size === key ? "#ffffff" : palette.text,
                }}
              >
                {key.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <span
          className="mx-0.5 hidden h-5 w-px sm:block"
          style={{ background: palette.border }}
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={() => changeTheme(theme === "cream" ? "charcoal" : "cream")}
          aria-pressed={theme === "charcoal"}
          className="flex h-9 items-center gap-1.5 rounded-full border px-3 text-[10.5px] font-semibold sm:h-auto sm:py-1.5 sm:text-[10px]"
          style={{ borderColor: palette.border, color: palette.text }}
        >
          {theme === "cream" ? (
            <Moon className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Sun className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {theme === "cream" ? "Dark charcoal" : "Warm cream"}
        </button>

        <button
          type="button"
          onClick={onDownload}
          disabled={!sectionHtml}
          className="flex h-9 items-center gap-1.5 rounded-full border px-3 text-[10.5px] font-semibold disabled:opacity-40 sm:h-auto sm:py-1.5 sm:text-[10px]"
          style={{ borderColor: palette.border, color: palette.text }}
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download
        </button>

        <span className="ml-auto text-[10px] font-semibold" style={{ color: palette.muted }}>
          {percent}%
        </span>
      </div>

      <article
        className="rounded-[22px] border p-5 shadow-[0_24px_50px_-40px_rgba(28,25,23,0.6)] md:p-8"
        style={{ background: palette.page, borderColor: palette.border, color: palette.text }}
      >
        {section ? (
          <p
            className="mb-4 border-b pb-3 text-[9px] font-semibold uppercase tracking-[0.22em]"
            style={{ color: palette.muted, borderColor: palette.border }}
          >
            {section.title}
          </p>
        ) : null}

        {sectionState === "loading" ? (
          <div className="space-y-3" aria-label="Loading the section">
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-3.5 animate-pulse rounded-full"
                style={{ background: palette.border, width: `${92 - i * 7}%` }}
              />
            ))}
          </div>
        ) : sectionState === "missing" ? (
          <div className="py-1">
            <p className="font-serifd text-[16px] leading-relaxed">
              This chapter hasn’t been imported into the church library yet.
            </p>
            <p className="mt-2 text-[12px] leading-relaxed" style={{ color: palette.muted }}>
              Its text isn’t in the database. Ask the church office to import it, then open the book
              again.
            </p>
            {sectionIndex < sections.length - 1 ? (
              <button
                type="button"
                onClick={() => setSectionIndex((index) => Math.min(sections.length - 1, index + 1))}
                className="mt-4 rounded-full border px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.12em]"
                style={{ borderColor: palette.border, color: palette.text }}
              >
                Next section
              </button>
            ) : null}
          </div>
        ) : sectionState === "error" ? (
          <div>
            <p className="font-serifd text-[16px] leading-relaxed">{sectionError}</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setRetryKey((key) => key + 1)}
                className="rounded-full border px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.12em]"
                style={{ borderColor: palette.border, color: palette.text }}
              >
                Try again
              </button>
              {sectionIndex < sections.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setSectionIndex((index) => Math.min(sections.length - 1, index + 1))}
                  className="rounded-full border px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.12em]"
                  style={{ borderColor: palette.border, color: palette.text }}
                >
                  Next section
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div
            className="ccel-prose"
            style={{ fontSize: `${SIZES[size]}px`, lineHeight: 1.75 }}
            dangerouslySetInnerHTML={{ __html: sectionHtml }}
          />
        )}

        {children.length &&
        (sectionState === "error" ||
          sectionState === "missing" ||
          (sectionState === "ready" && sectionHtml.replace(/<[^>]+>/g, " ").trim().length < 400)) ? (
          <div className="mt-5 border-t pt-4" style={{ borderColor: palette.border }}>
            <p
              className="mb-2 text-[9px] font-semibold uppercase tracking-[0.18em]"
              style={{ color: palette.muted }}
            >
              Continues in
            </p>
            <ul className="space-y-1.5">
              {children.map((child) => (
                <li key={child.slug}>
                  <button
                    type="button"
                    onClick={() => setSectionIndex(sections.indexOf(child))}
                    className="text-left font-serifd text-[14px] underline decoration-1 underline-offset-2"
                    style={{ color: palette.text }}
                  >
                    {child.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </article>

      <div className="mt-4">
        <div
          className="mb-3 h-1.5 w-full overflow-hidden rounded-full"
          style={{ background: palette.border }}
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Reading progress"
        >
          <span
            className="block h-full rounded-full bg-[#ff6600] transition-[width]"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            className="pill-btn disabled:opacity-40"
            disabled={sectionIndex <= 0}
            onClick={() => setSectionIndex((index) => Math.max(0, index - 1))}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous
          </button>
          <span className="text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-mu">
            Section {sectionIndex + 1} of {sections.length}
          </span>
          <button
            type="button"
            className="pill-btn disabled:opacity-40"
            disabled={sectionIndex >= sections.length - 1}
            onClick={() => setSectionIndex((index) => Math.min(sections.length - 1, index + 1))}
          >
            Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <TableOfContents
        open={tocOpen}
        onOpenChange={setTocOpen}
        sections={sections}
        currentIndex={sectionIndex}
        onSelect={(index) => {
          setSectionIndex(index);
          setTocOpen(false);
        }}
      />
    </div>
  );
}
