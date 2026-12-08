/**
 * Import clean chapters for the Christian classics into Supabase.
 *
 * The reader serves every chapter from `ccel_book_sections`, so it never has to
 * call CCEL (which answers automated requests for uncached chapters with HTTP
 * 403). This script resolves each catalogue work to a public-domain text from an
 * open Christian source — Project Gutenberg first, Internet Archive second — and
 * stores its chapters in that table. A work with no open edition falls back to
 * CCEL's own static ThML file (`https://ccel.org/ccel/<author>/<work>.xml`),
 * whose top-level divisions become the chapters.
 *
 * Only `source = 'ccel'` catalogue rows are touched; church uploads are never
 * read or written. Each work is committed on its own, and a work that already
 * has `content_imported_at` is skipped unless --force is given, so a long sweep
 * can be stopped and re-run to resume where it left off.
 *
 * Only chapters with real text are written, and a work whose import fails is
 * cleared again, so broken or partial books never leave blank sections behind.
 * The run ends with a per-book report of successes (with chapter counts) and
 * failures (with the source URL, HTTP status and reason).
 *
 * Usage (from the repository root, with the app's Supabase credentials):
 *
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 *     node supabase/scripts/sync-ccel-sections.mjs
 *
 * Options:
 *   --book=<author_slug>/<work_slug>  only this work (repeatable)
 *   --all                             every available catalogue work
 *   --limit=<n>                       stop after n works
 *   --batch-size=<n>                  works per batch (default: 10)
 *   --force                           re-import works already stored
 *   --static-only                     read CCEL's static ThML file only (no
 *                                     Gutenberg/Archive search)
 *   --skip=<author>/<work>,...        works a resumed sweep should not retry
 *   --delay-ms=<n>                    pause between works (default: 800)
 *   --request-delay-ms=<n>            pause between upstream requests (default: 300)
 *   --retries=<n>                     retries per transient request failure (default: 3)
 *   --report=<path>                   also write the run report as JSON
 *   --dry-run                         resolve sources without writing anything
 */

/* global process, console, fetch, setTimeout */

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { sanitizeCcelHtml } from "../../src/lib/ccelHtml.js";
import {
  SourceError,
  buildSectionRows,
  fetchWithRetry,
  loadOpenText,
  splitIntoChapters,
} from "./openChristianText.mjs";
import { thmlSections } from "./ccelStaticSections.mjs";

const DEFAULT_DELAY_MS = 800;
const DEFAULT_BATCH_SIZE = 10;
const DEFAULT_REQUEST_DELAY_MS = 300;
const DEFAULT_RETRIES = 3;
const INSERT_BATCH = 10;
const MIN_CHAPTER_CHARS = 100;
// CCEL's own ThML master file for a work, served from its static archive.
const STATIC_BASE = "https://ccel.org/ccel";

const POPULAR_BOOKS = [
  "kempis/imitation",
  "augustine/confessions",
  "bunyan/pilgrim",
  "lawrence/practice",
  "spurgeon/morneve",
  "spurgeon/grace",
  "murray/prayer",
  "murray/surrender",
  "calvin/institutes",
  "calvin/calcom01",
  "calvin/calcom34",
  "calvin/calcom38",
  "henry/mhc1",
];

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");
  process.exit(1);
}

const REST = `${SUPABASE_URL}/rest/v1`;
const headers = {
  apikey: SERVICE_KEY,
  authorization: `Bearer ${SERVICE_KEY}`,
  "content-type": "application/json",
};

const args = process.argv.slice(2);
const books = args.filter((arg) => arg.startsWith("--book=")).map((arg) => arg.slice(7));
const allBooks = args.includes("--all");
const force = args.includes("--force");
const dryRun = args.includes("--dry-run");
// Skip the open-edition search and read CCEL's static ThML file directly: one
// request per work instead of a search plus downloads, for a whole-catalogue sweep.
const staticOnly = args.includes("--static-only");
// Works a resumed sweep should not retry, as a comma-separated list.
const skipWorks = new Set(
  args
    .filter((arg) => arg.startsWith("--skip="))
    .flatMap((arg) => arg.slice(7).split(","))
    .map((pair) => pair.trim())
    .filter(Boolean),
);
const reportArg = args.find((arg) => arg.startsWith("--report="));
const reportPath = reportArg ? reportArg.slice(9) : "";

function numberArg(name, fallback) {
  const arg = args.find((entry) => entry.startsWith(`--${name}=`));
  return arg ? Number(arg.slice(name.length + 3)) : fallback;
}

const limit = numberArg("limit", Infinity);
const batchSize = numberArg("batch-size", DEFAULT_BATCH_SIZE);
const delayMs = numberArg("delay-ms", DEFAULT_DELAY_MS);
const requestDelayMs = numberArg("request-delay-ms", DEFAULT_REQUEST_DELAY_MS);
const retries = numberArg("retries", DEFAULT_RETRIES);

const positive = (value) => Number.isInteger(value) && value >= 1;
const nonNegative = (value) => Number.isInteger(value) && value >= 0;

if (
  (limit !== Infinity && !positive(limit)) ||
  !positive(batchSize) ||
  !nonNegative(delayMs) ||
  !nonNegative(requestDelayMs) ||
  !nonNegative(retries)
) {
  console.error(
    "Use a positive integer for --limit, --batch-size and --retries, " +
      "and a non-negative integer for --delay-ms and --request-delay-ms.",
  );
  process.exit(1);
}

const requestOptions = { retries, retryDelayMs: delayMs, minIntervalMs: requestDelayMs };

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function textLength(html) {
  return String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length;
}

function chunks(items, size) {
  const out = [];
  for (let index = 0; index < items.length; index += size) out.push(items.slice(index, index + size));
  return out;
}

function workLabel(book) {
  return `${book.author_slug}/${book.work_slug}`;
}

function describeFailure(failure) {
  const status = failure.status ? `HTTP ${failure.status} — ` : "";
  const url = failure.url ? ` (${failure.url})` : "";
  return `${status}${failure.reason}${url}`;
}

/** Drop works the caller asked to skip — usually ones an earlier run failed. */
function skipListed(rows) {
  if (!skipWorks.size) return rows;
  return rows.filter((row) => !skipWorks.has(`${row.author_slug}/${row.work_slug}`));
}

async function loadBooks() {
  const select = "id,title,author,author_slug,work_slug,sections,content_imported_at";
  if (books.length) {
    const filters = books
      .map((pair) => {
        const [author, work] = pair.split("/");
        return `and(author_slug.eq.${author},work_slug.eq.${work})`;
      })
      .join(",");
    const query = `${REST}/ccel_library_books?select=${select}&source=eq.ccel&or=(${filters})`;
    const response = await fetch(query, { headers });
    if (!response.ok) throw new Error(`Could not read the catalogue (HTTP ${response.status}).`);
    return response.json();
  }

  if (allBooks) {
    // Only works that still need content, so a resumed sweep moves forward
    // instead of re-reading the whole catalogue.
    const pending = force ? "" : "&content_imported_at=is.null";
    const query = `${REST}/ccel_library_books?select=${select}&source=eq.ccel&is_available=eq.true&order=title${pending}`;
    const response = await fetch(query, { headers });
    if (!response.ok) throw new Error(`Could not read the catalogue (HTTP ${response.status}).`);
    return skipListed(await response.json());
  }

  const popularFilters = POPULAR_BOOKS.map((pair) => {
    const [author, work] = pair.split("/");
    return `and(author_slug.eq.${author},work_slug.eq.${work})`;
  });
  const query =
    `${REST}/ccel_library_books?select=${select}&source=eq.ccel&is_available=eq.true` +
    `&or=(${["is_featured.eq.true", ...popularFilters].join(",")})&order=title`;
  const response = await fetch(query, { headers });
  if (!response.ok) throw new Error(`Could not read the catalogue (HTTP ${response.status}).`);
  return skipListed(await response.json());
}

async function deleteStoredSections(bookId) {
  const response = await fetch(`${REST}/ccel_book_sections?book_id=eq.${bookId}`, {
    method: "DELETE",
    headers,
  });
  if (!response.ok) throw new Error(`Could not clear old sections (HTTP ${response.status}).`);
}

/** Store chapters, skipping anything without readable text. Returns rows saved. */
async function storeSections(bookId, rows) {
  const storable = rows.filter((row) => textLength(row.html_content) > 0);
  if (storable.length < rows.length) {
    console.warn(`  dropped ${rows.length - storable.length} empty chapter(s)`);
  }
  for (const batch of chunks(storable, INSERT_BATCH)) {
    const response = await fetch(`${REST}/ccel_book_sections?on_conflict=book_id,section_slug`, {
      method: "POST",
      headers: { ...headers, prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(
        batch.map((row) => ({
          book_id: bookId,
          section_slug: row.section_slug,
          section_index: row.section_index,
          title: row.title,
          html_content: row.html_content,
          updated_at: new Date().toISOString(),
        })),
      ),
    });
    if (!response.ok) {
      throw new Error(`Could not store sections (HTTP ${response.status}): ${await response.text()}`);
    }
  }
  return storable.length;
}

async function markImported(book, source, rows) {
  const response = await fetch(`${REST}/ccel_library_books?id=eq.${book.id}`, {
    method: "PATCH",
    headers: { ...headers, prefer: "return=minimal" },
    body: JSON.stringify({
      sections: rows.map((row) => ({
        slug: row.section_slug,
        title: row.title,
        order: row.section_index,
      })),
      content_source: source,
      content_imported_at: new Date().toISOString(),
    }),
  });
  if (!response.ok) throw new Error(`Could not update the catalogue row (HTTP ${response.status}).`);
}

/** Turn every downloaded part of a work into sanitized, ordered chapter rows. */
function chaptersFor(book, openText) {
  const chapters = [];
  openText.parts.forEach((part, partIndex) => {
    const fallback = openText.parts.length > 1 ? `Volume ${partIndex + 1}` : book.title;
    for (const chapter of splitIntoChapters(part, fallback)) {
      const html = sanitizeCcelHtml(chapter.html);
      if (textLength(html) < MIN_CHAPTER_CHARS) continue;
      const title =
        openText.parts.length > 1 ? `Volume ${partIndex + 1}: ${chapter.title}` : chapter.title;
      chapters.push({ title, html });
    }
  });
  return buildSectionRows(book.work_slug, chapters);
}

/**
 * CCEL's own ThML master file as chapters, for a work no open edition covers.
 * The file is static (not the CCEL reader endpoint that answers automated
 * requests with HTTP 403), and its top-level divisions are the work's chapters —
 * or, for a reference work, its letter groups.
 */
async function loadStaticSections(book, requestOptions) {
  const url = `${STATIC_BASE}/${book.author_slug}/${book.work_slug}.xml`;
  const response = await fetchWithRetry(url, { timeout: 120000, ...requestOptions });
  const rows = thmlSections(await response.text(), book.work_slug);
  if (!rows.length) {
    throw new SourceError(`No readable chapters in ${url}.`, {
      url,
      reason: "parsed text is empty (no chapters with content)",
    });
  }
  return { rows, source: "CCEL static archive", url };
}

async function importBook(book) {
  let rows = [];
  let source = "";
  let url = "";

  if (staticOnly) {
    const staticWork = await loadStaticSections(book, requestOptions);
    rows = staticWork.rows;
    source = staticWork.source;
    url = staticWork.url;
  } else {
    try {
      const openText = await loadOpenText(book, requestOptions);
      rows = chaptersFor(book, openText).filter((row) => textLength(row.html_content) > 0);
      source = openText.source;
      url = openText.url;
      if (!rows.length) {
        throw new SourceError(`No readable text in ${openText.source}.`, {
          url,
          reason: "parsed text is empty (no chapters with content)",
        });
      }
    } catch (error) {
      // No open edition, or one with no readable text: fall back to CCEL's static
      // archive file so the work still opens in the reader.
      try {
        const staticWork = await loadStaticSections(book, requestOptions);
        rows = staticWork.rows;
        source = staticWork.source;
        url = staticWork.url;
      } catch (staticError) {
        throw new SourceError(`${error.message} No CCEL archive file either: ${staticError.message}`, {
          url: error.url,
          status: error.status,
          reason: error.reason,
        });
      }
    }
  }

  if (dryRun) {
    const bytes = rows.reduce((sum, row) => sum + (row.html_content || "").length, 0);
    return { chapters: rows.length, source, url, bytes };
  }

  await deleteStoredSections(book.id);
  try {
    const saved = await storeSections(book.id, rows);
    await markImported(book, source, rows);
    return { chapters: saved, source, url };
  } catch (error) {
    // Never leave a half-written work behind: it would render blank chapters.
    await deleteStoredSections(book.id).catch(() => {});
    throw error;
  }
}

function printReport(report) {
  const line = "─".repeat(64);
  const chapterTotal = report.succeeded.reduce((sum, entry) => sum + entry.chapters, 0);

  console.log(`\n${line}\nImport report\n${line}`);
  console.log(`Succeeded: ${report.succeeded.length} work(s), ${chapterTotal} chapter(s)`);
  for (const entry of report.succeeded) {
    console.log(`  ✔ ${entry.work} — ${entry.chapters} chapter(s) from ${entry.source}`);
  }

  console.log(`\nFailed: ${report.failed.length} work(s)`);
  for (const entry of report.failed) {
    console.log(`  ✖ ${entry.work} — ${describeFailure(entry)}`);
  }

  if (report.skipped.length) {
    console.log(`\nSkipped: ${report.skipped.length} work(s)`);
    for (const entry of report.skipped) console.log(`  - ${entry.work} — ${entry.reason}`);
  }

  console.log(
    `\nTotal: ${report.succeeded.length} succeeded, ` +
      `${report.failed.length} failed, ${report.skipped.length} skipped.`,
  );
}

const catalogue = (await loadBooks()).slice(0, limit);
if (!catalogue.length) {
  console.log("No catalogue works matched.");
  process.exit(0);
}

const report = { startedAt: new Date().toISOString(), dryRun, succeeded: [], failed: [], skipped: [] };
const batches = chunks(catalogue, batchSize);

for (const [batchIndex, batch] of batches.entries()) {
  console.log(`\nBatch ${batchIndex + 1}/${batches.length} (${batch.length} work(s))`);

  for (const book of batch) {
    const label = workLabel(book);

    if (book.content_imported_at && !force) {
      report.skipped.push({ work: label, title: book.title, reason: "already imported" });
      console.log(`- ${label}: already imported, skipping`);
      continue;
    }

    try {
      const result = await importBook(book);
      report.succeeded.push({ work: label, title: book.title, ...result });
      console.log(`✔ ${label}: ${result.chapters} chapter(s) from ${result.source}`);
    } catch (error) {
      const failure = {
        work: label,
        title: book.title,
        url: error.url || "",
        status: error.status || 0,
        reason: error.reason || error.message || "unknown error",
      };
      report.failed.push(failure);
      console.warn(`✖ ${label}: ${describeFailure(failure)}`);
    }

    await sleep(delayMs);
  }
}

report.finishedAt = new Date().toISOString();
printReport(report);

if (reportPath) {
  const absolute = resolve(process.cwd(), reportPath);
  await mkdir(dirname(absolute), { recursive: true });
  await writeFile(absolute, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`\nReport written to ${absolute}`);
}
