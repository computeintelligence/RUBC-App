/**
 * The Christian classics library.
 *
 * The catalogue lives in Supabase (`ccel_library_books`, kept in step by
 * supabase/scripts/sync-ccel-catalogue.mjs) alongside the church's own uploads.
 * A work's chapters live in `ccel_book_sections`, imported from open public-domain
 * Christian sources (Project Gutenberg, Internet Archive) by
 * supabase/scripts/sync-ccel-sections.mjs. The reader reads those chapters
 * directly from Supabase, so it never depends on live CCEL requests (CCEL answers
 * uncached automated requests with an HTTP 403 challenge).
 */

import { jsPDF } from "jspdf";
import { localKeys, readLocal, removeLocal, writeLocal } from "./bookCache";
import { ccelHtmlToText, sanitizeCcelHtml } from "./ccelHtml";

const SECTION_TTL = 30 * 24 * 60 * 60 * 1000;
// Bumped whenever cached sections could hold something the reader must not show:
// older entries are dropped on the next open instead of being read back.
const SECTION_CACHE_VERSION = "v4";
const SECTION_CACHE_PREFIX = "rubc-ccel-section:";
// A cached value that is really an error page (or one of our failures) must never
// be rendered as a chapter.
const CACHED_ERROR =
  /Error\s*-\s*Christian Classics Ethereal Library|There does not appear to be a reader compatible version|That section could not be loaded|CCEL responded \d+|Establishing a secure connection|blocking automated requests/i;
const memoryCache = new Map();

/** A chapter that has not been imported into the library yet. */
function notImportedError(section) {
  const error = new Error(
    section?.title
      ? `“${section.title}” hasn’t been imported into the library yet.`
      : "This chapter hasn’t been imported into the library yet.",
  );
  error.code = "NOT_IMPORTED";
  return error;
}

/**
 * The classics tab's filter pills. Categories are the era of the work, derived
 * from its author's dates when the catalogue is synced.
 */
export const LIBRARY_FILTERS = [
  { id: "all", label: "All" },
  { id: "church-fathers", label: "Church Fathers", category: "Church Fathers" },
  { id: "medieval", label: "Medieval", category: "Medieval" },
  { id: "reformation", label: "Reformation", category: "Reformation" },
  { id: "modern", label: "Modern", category: "Modern" },
  { id: "commentaries", label: "Commentaries" },
  { id: "bookmarked", label: "Bookmarked" },
];

/** The category a filter pill asks the catalogue for, if any. */
export function filterCategory(filter) {
  return LIBRARY_FILTERS.find((option) => option.id === filter)?.category || null;
}

/** Does a catalogue row belong to the selected filter pill? */
export function matchesFilter(book, filter, bookmarkedIds = new Set()) {
  if (filter === "all") return true;
  if (filter === "bookmarked") return bookmarkedIds.has(book.id);
  if (filter === "commentaries") {
    return !!book.is_commentary || /commentar/i.test(book.category || "");
  }
  const category = filterCategory(filter);
  return category ? book.category === category : true;
}

/** Instant search across a book's title, author and description. */
export function searchBooks(books, query) {
  const words = String(query || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return books;
  return books.filter((book) => {
    const text = `${book.title} ${book.author} ${book.description || ""} ${book.category}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

export function sectionAt(book, index) {
  const sections = book?.sections || [];
  if (!sections.length) return null;
  return sections[Math.min(Math.max(index, 0), sections.length - 1)];
}

export function sectionIndexFor(book, slugOrIndex) {
  const sections = book?.sections || [];
  if (!sections.length) return 0;
  if (typeof slugOrIndex === "number" && Number.isFinite(slugOrIndex)) {
    return Math.min(Math.max(slugOrIndex, 0), sections.length - 1);
  }
  const index = sections.findIndex((section) => section.slug === slugOrIndex);
  return index >= 0 ? index : 0;
}

export function sectionProgress(index, total) {
  if (!total) return 0;
  return Math.round(((index + 1) / total) * 100);
}

/** Where a catalogue row opens: a church file or the in-app CCEL reader. */
export function bookLink(book, progress = null) {
  if (book.source === "church") {
    return { to: `/library/${book.id}` };
  }
  // Progress parked on the first section is a title page, not a place to resume:
  // the reader opens on the work's text instead.
  const index = progress?.current_section_index || 0;
  const section =
    index > 0 ? progress?.current_section_slug || sectionAt(book, index)?.slug : null;
  return {
    to: `/library/read/${book.id}${section ? `?section=${encodeURIComponent(section)}` : ""}`,
  };
}

function sectionCacheKey(bookId, section) {
  return `${SECTION_CACHE_PREFIX}${SECTION_CACHE_VERSION}:${bookId}/${section.slug}`;
}

/**
 * Drop cached sections that can't be trusted: entries from an older cache
 * version and any entry that is really an error page. Runs once when the reader
 * opens, so a bad cache never keeps a book closed.
 */
export function pruneCachedSections() {
  for (const key of localKeys(SECTION_CACHE_PREFIX)) {
    if (!key.startsWith(`${SECTION_CACHE_PREFIX}${SECTION_CACHE_VERSION}:`)) {
      removeLocal(key);
      continue;
    }
    if (CACHED_ERROR.test(String(readLocal(key) || ""))) removeLocal(key);
  }
}

/**
 * The chapters already imported into the library, in reading order.
 *
 * The reader's table of contents comes from `ccel_book_sections` itself, so a
 * work whose text has not been imported is reported as empty instead of being
 * fetched live from CCEL.
 */
export async function fetchImportedWork(client, bookId) {
  if (!client || !bookId) return { sections: [], count: 0 };
  const { data, error } = await client
    .from("ccel_book_sections")
    .select("section_slug,title,section_index")
    .eq("book_id", bookId)
    .order("section_index", { ascending: true });
  if (error) throw error;
  const sections = (data || []).map((row, index) => ({
    slug: row.section_slug,
    title: row.title || row.section_slug,
    order: row.section_index || index + 1,
  }));
  return { sections, count: sections.length };
}

/** The sections nested under one section — a chapter's parts, a book's chapters. */
export function childSections(sections, section) {
  if (!section?.slug) return [];
  const prefix = `${section.slug}.`;
  return (sections || []).filter((candidate) => candidate.slug.startsWith(prefix));
}

/**
 * One imported chapter's sanitized HTML, read from `ccel_book_sections`. Cached
 * in localStorage so page turns are instant and the last-read chapters still
 * open offline. Throws an error with code NOT_IMPORTED when the chapter has not
 * been imported yet.
 */
export async function fetchImportedSection(client, book, section) {
  if (!book?.id || !section?.slug) {
    throw new Error("This work has no readable chapters.");
  }

  const key = sectionCacheKey(book.id, section);
  if (memoryCache.has(key)) return memoryCache.get(key);
  const cached = readLocal(key, SECTION_TTL);
  if (cached && !CACHED_ERROR.test(String(cached))) {
    const html = sanitizeCcelHtml(cached);
    memoryCache.set(key, html);
    return html;
  }
  if (cached) removeLocal(key);

  const { data, error } = await client
    .from("ccel_book_sections")
    .select("html_content")
    .eq("book_id", book.id)
    .eq("section_slug", section.slug)
    .maybeSingle();
  if (error) throw error;
  if (!data?.html_content) throw notImportedError(section);

  const html = sanitizeCcelHtml(data.html_content);
  memoryCache.set(key, html);
  writeLocal(key, html);
  return html;
}

function safeFileName(title) {
  return String(title || "book")
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90);
}

/** Save the open section to the member's device as a PDF. */
export function downloadSectionPdf(book, section, html) {
  const text = ccelHtmlToText(html);
  if (!text) return;

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 56;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const usable = pageWidth - margin * 2;
  const lineHeight = 15;
  let y = margin;

  doc.setFont("times", "bold");
  doc.setFontSize(19);
  const heading = doc.splitTextToSize(String(book.title || "Untitled"), usable);
  doc.text(heading, margin, y);
  y += heading.length * 23 + 4;

  doc.setFont("times", "italic");
  doc.setFontSize(12);
  doc.text(String(book.author || ""), margin, y);
  y += 20;

  doc.setFont("times", "normal");
  doc.setFontSize(12);
  if (section?.title) {
    doc.text(doc.splitTextToSize(section.title, usable), margin, y);
    y += 24;
  }

  doc.setFontSize(11.5);
  for (const paragraph of text.split(/\n{2,}/)) {
    const block = paragraph.trim();
    if (!block) continue;
    for (const line of doc.splitTextToSize(block, usable)) {
      if (y > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      doc.text(line, margin, y);
      y += lineHeight;
    }
    y += 6;
  }

  doc.save(`${safeFileName(`${book.title} - ${section?.title || ""}`)}.pdf`);
}
