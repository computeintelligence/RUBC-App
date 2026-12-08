import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookMarked,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Library,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import PageTitle from "@/components/shell/PageTitle";
import EmptyState from "@/components/shell/EmptyState";
import BookCard from "@/components/library/BookCard";
import { ContinueReadingBanner, SavedBooks } from "@/components/library/ContinueReading";
import { supabase } from "@/lib/supabase";
import { listReadingProgress, toggleBookmark } from "@/lib/readingProgress";
import { LIBRARY_FILTERS, filterCategory, searchBooks } from "@/lib/ccel";

const PAGE_SIZE = 24;

export default LibraryPage;

function useDebounced(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** The page numbers to show, with null standing in for a gap. */
function pageWindow(page, pageCount) {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const pages = new Set([1, pageCount, page - 1, page, page + 1]);
  const sorted = [...pages].filter((n) => n >= 1 && n <= pageCount).sort((a, b) => a - b);
  const out = [];
  let previous = 0;
  for (const n of sorted) {
    if (previous && n - previous > 1) out.push(null);
    out.push(n);
    previous = n;
  }
  return out;
}

function Pagination({ page, pageCount, onChange, label }) {
  if (pageCount <= 1) return null;
  return (
    <nav className="mt-5 flex flex-wrap items-center justify-center gap-1.5" aria-label={label}>
      <button
        type="button"
        className="icon-btn h-9 w-9"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      {pageWindow(page, pageCount).map((n, index) =>
        n === null ? (
          <span key={`gap-${index}`} className="px-1 text-[11px] text-mu" aria-hidden="true">
            …
          </span>
        ) : (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-current={n === page ? "page" : undefined}
            className={`h-9 min-w-9 rounded-full border px-2 text-[11.5px] font-semibold transition-colors ${
              n === page
                ? "border-[#ff6600] bg-[#ff6600] text-white"
                : "border-[var(--line)] text-ink hover:border-[var(--brand)]"
            }`}
          >
            {n}
          </button>
        ),
      )}
      <button
        type="button"
        className="icon-btn h-9 w-9"
        onClick={() => onChange(page + 1)}
        disabled={page >= pageCount}
        aria-label="Next page"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  );
}

function LibraryPage() {
  const [tab, setTab] = useState("church");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounced(query);
  const [progressRows, setProgressRows] = useState([]);

  // The church's own uploads.
  const [churchBooks, setChurchBooks] = useState([]);
  const [churchState, setChurchState] = useState("loading");
  const [churchError, setChurchError] = useState(null);

  // The Christian classics catalogue.
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [books, setBooks] = useState([]);
  const [total, setTotal] = useState(0);
  const [classicsState, setClassicsState] = useState("loading");
  const [classicsError, setClassicsError] = useState(null);

  const progressMap = useMemo(() => {
    const map = {};
    for (const row of progressRows) map[row.book_id] = row;
    return map;
  }, [progressRows]);

  const bookmarkedIds = useMemo(
    () => new Set(progressRows.filter((row) => row.is_bookmarked).map((row) => row.book_id)),
    [progressRows],
  );

  const refreshProgress = useCallback(async () => {
    try {
      setProgressRows(await listReadingProgress(supabase));
    } catch {
      // Browsing the catalogue still works without progress.
    }
  }, []);

  useEffect(() => {
    refreshProgress();
  }, [refreshProgress]);

  const loadChurch = useCallback(async () => {
    setChurchState("loading");
    setChurchError(null);
    const { data, error } = await supabase
      .from("ccel_library_books")
      .select("*")
      .eq("source", "church")
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) {
      setChurchError(error.message);
      setChurchState("error");
      return;
    }
    setChurchBooks(data || []);
    setChurchState("ready");
  }, []);

  useEffect(() => {
    loadChurch();
  }, [loadChurch]);

  // The classics are paged by the database: 1,300 works never load at once.
  const loadClassics = useCallback(async () => {
    if (filter === "bookmarked" && !bookmarkedIds.size) {
      setBooks([]);
      setTotal(0);
      setClassicsState("ready");
      return;
    }

    setClassicsState("loading");
    setClassicsError(null);

    const from = (page - 1) * PAGE_SIZE;
    let request = supabase
      .from("ccel_library_books")
      .select("*", { count: "exact" })
      .eq("source", "ccel")
      // CCEL holds a few works as metadata only; they are not offered to read.
      .eq("is_available", true)
      // Works whose text has not been imported yet are hidden until storage allows.
      .not("content_imported_at", "is", null);

    const term = debouncedQuery.trim().replace(/[%,()]/g, " ").trim();
    if (term) request = request.or(`title.ilike.%${term}%,author.ilike.%${term}%`);

    const category = filterCategory(filter);
    if (category) request = request.eq("category", category);
    if (filter === "commentaries") request = request.eq("is_commentary", true);
    if (filter === "bookmarked") request = request.in("id", [...bookmarkedIds]);

    const { data, error, count } = await request
      .order("is_featured", { ascending: false })
      .order("title", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      setClassicsError(error.message);
      setClassicsState("error");
      return;
    }
    setBooks(data || []);
    setTotal(count || 0);
    setClassicsState("ready");
  }, [page, debouncedQuery, filter, bookmarkedIds]);

  useEffect(() => {
    loadClassics();
  }, [loadClassics]);

  // A new search or category starts again from the first page.
  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, filter]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const save = async (book, current) => {
    setProgressRows((rows) => {
      const existing = rows.find((row) => row.book_id === book.id);
      if (existing) {
        return rows.map((row) =>
          row === existing ? { ...row, is_bookmarked: !current } : row,
        );
      }
      return [
        {
          id: `optimistic-${book.id}`,
          book_id: book.id,
          book,
          current_section_index: 0,
          progress_percent: 0,
          is_bookmarked: true,
        },
        ...rows,
      ];
    });
    try {
      await toggleBookmark(supabase, book.id, current);
      toast(current ? "Removed from saved books" : "Saved to your reading list");
    } catch {
      toast("Couldn’t update your saved books.");
    }
    refreshProgress();
  };

  const savedRows = progressRows.filter((row) => row.is_bookmarked && row.book);

  const churchFiltered = useMemo(
    () => searchBooks(churchBooks, debouncedQuery),
    [churchBooks, debouncedQuery],
  );

  const skeleton = (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <div key={i} className="h-[236px] animate-pulse rounded-[22px] bg-[rgba(25,21,16,0.05)]" />
      ))}
    </div>
  );

  return (
    <div>
      <PageTitle
        eyebrow="Members portal"
        title="Library"
        subtitle="Church resources and Christian classics"
      />

      <ContinueReadingBanner />
      <SavedBooks rows={savedRows} />

      <div className="mb-4 flex gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] p-1">
        {[
          { id: "church", label: "Church resources", icon: Library },
          { id: "classics", label: "Christian classics", icon: BookMarked, accent: true },
        ].map(({ id, label, icon: Icon, accent }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            aria-pressed={tab === id}
            className={`flex flex-1 items-center justify-center gap-2 rounded-full px-2.5 py-2.5 text-[11px] font-semibold transition-colors ${
              tab === id
                ? "bg-[#1c1917] text-[#faf7f2]"
                : "text-[#7c7166] hover:text-[#1c1917]"
            }`}
          >
            <Icon
              className={`h-3.5 w-3.5 flex-none ${accent ? "text-[#c9a76b]" : ""}`}
              aria-hidden="true"
            />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      <div className="mb-3 flex items-center gap-2.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-3">
        <Search className="h-4 w-4 text-mu" aria-hidden="true" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            tab === "classics" ? "Search the Christian classics" : "Search church resources"
          }
          aria-label={
            tab === "classics" ? "Search the Christian classics" : "Search church resources"
          }
          className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-mu"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="text-[10px] font-semibold uppercase tracking-[0.12em] text-mu hover:text-[var(--brand)]"
          >
            Clear
          </button>
        ) : null}
      </div>

      {tab === "church" ? (
        <section aria-label="Church resources and study guides">
          {churchState === "loading" ? (
            skeleton
          ) : churchState === "error" ? (
            <EmptyState
              icon={BookOpen}
              title="The church library didn’t load"
              hint={churchError}
              action={
                <button type="button" className="pill-btn mt-2" onClick={loadChurch}>
                  Try again
                </button>
              }
            />
          ) : churchFiltered.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={churchBooks.length ? "Nothing matches that search" : "Nothing published yet"}
              hint={
                churchBooks.length
                  ? "Try another word or clear your search."
                  : "The church office publishes study guides and books here."
              }
            />
          ) : (
            <>
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-mu">
                {churchFiltered.length} {churchFiltered.length === 1 ? "resource" : "resources"}
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                {churchFiltered.map((book) => (
                  <BookCard
                    key={book.id}
                    book={book}
                    progress={progressMap[book.id]}
                    saved={bookmarkedIds.has(book.id)}
                    onToggleSave={save}
                  />
                ))}
              </div>
            </>
          )}
        </section>
      ) : (
        <section aria-label="Christian classics">
          <div className="no-scrollbar -mx-[18px] mb-4 flex gap-2 overflow-x-auto px-[18px] md:mx-0 md:px-0">
            {LIBRARY_FILTERS.map((option) => (
              <button
                key={option.id}
                type="button"
                data-on={filter === option.id}
                onClick={() => setFilter(option.id)}
                className="chip"
                aria-pressed={filter === option.id}
              >
                {option.label}
              </button>
            ))}
          </div>

          {classicsState === "loading" ? (
            skeleton
          ) : classicsState === "error" ? (
            <EmptyState
              icon={BookOpen}
              title="The classics didn’t load"
              hint={classicsError}
              action={
                <button type="button" className="pill-btn mt-2" onClick={loadClassics}>
                  Try again
                </button>
              }
            />
          ) : books.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={filter === "bookmarked" ? "No saved books yet" : "Nothing matches that search"}
              hint={
                filter === "bookmarked"
                  ? "Save a book with the bookmark button and it will appear here."
                  : "Try another word or choose a different category."
              }
            />
          ) : (
            <>
              <div className="mb-2 flex items-baseline justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-mu">
                  {total.toLocaleString("en-ZA")} {total === 1 ? "book" : "books"}
                </span>
                <span className="text-[10px] text-mu">
                  Page {page} of {pageCount}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                {books.map((book) => (
                  <BookCard
                    key={book.id}
                    book={book}
                    progress={progressMap[book.id]}
                    saved={bookmarkedIds.has(book.id)}
                    onToggleSave={save}
                  />
                ))}
              </div>
              <Pagination
                page={page}
                pageCount={pageCount}
                onChange={setPage}
                label="Classics pages"
              />
            </>
          )}
        </section>
      )}
    </div>
  );
}
