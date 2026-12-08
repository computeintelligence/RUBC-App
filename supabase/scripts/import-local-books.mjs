/**
 * Import Christian classics from local Markdown/text files into Supabase.
 *
 * This is the offline-first replacement for live scraping: drop a book file
 * into the books folder (default `supabase/library`, e.g. a Christian Open
 * Library download), and this script cleans it, splits it at its headings and
 * upserts the sections into `ccel_book_sections`. No network requests are made
 * to any book source.
 *
 * Files without an allowed license/source are skipped, and sections without
 * text are never written, so the reader never shows blank chapters.
 *
 * Usage (from the repository root, with the app's Supabase credentials):
 *
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 *     node supabase/scripts/import-local-books.mjs --dir=supabase/library
 *
 * Options:
 *   --dir=<path>        folder of book files (default: supabase/library)
 *   --book=<author>/<work>  only this catalogue work (repeatable)
 *   --batch-size=<n>    section rows per upsert request (default: 10)
 *   --dry-run           parse and report without writing anything
 *   --report=<path>     also write the run report as JSON
 *
 * File format (front matter + Markdown headings):
 *
 *   ---
 *   title: The Imitation of Christ
 *   author: Thomas a Kempis
 *   author_slug: kempis
 *   work_slug: imitation
 *   license: Public domain
 *   source: Christian Open Library
 *   ---
 *   ## Book One
 *   ...
 */

/* global process, console, fetch */

import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, extname, join, relative, resolve } from "node:path";
import { sanitizeCcelHtml } from "../../src/lib/ccelHtml.js";
import { buildSectionRows } from "./openChristianText.mjs";
import { parseBookFile } from "./localBookText.mjs";

const DEFAULT_DIR = "supabase/library";
const DEFAULT_BATCH_SIZE = 10;
const BOOK_EXTENSIONS = new Set([".md", ".markdown", ".txt", ".text"]);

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
const wanted = args.filter((arg) => arg.startsWith("--book=")).map((arg) => arg.slice(7));
const dryRun = args.includes("--dry-run");
const dirArg = args.find((arg) => arg.startsWith("--dir="));
const reportArg = args.find((arg) => arg.startsWith("--report="));

function numberArg(name, fallback) {
  const arg = args.find((entry) => entry.startsWith(`--${name}=`));
  return arg ? Number(arg.slice(name.length + 3)) : fallback;
}

const batchSize = numberArg("batch-size", DEFAULT_BATCH_SIZE);
if (!Number.isInteger(batchSize) || batchSize < 1) {
  console.error("Use a positive integer for --batch-size.");
  process.exit(1);
}

const booksDir = resolve(process.cwd(), dirArg ? dirArg.slice(6) : DEFAULT_DIR);
const reportPath = reportArg ? reportArg.slice(9) : "";

function textLength(html) {
  return String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length;
}

function chunks(items, size) {
  const out = [];
  for (let index = 0; index < items.length; index += size) out.push(items.slice(index, index + size));
  return out;
}

function workLabel(authorSlug, workSlug) {
  return `${authorSlug}/${workSlug}`;
}

/** Every book file under the books folder, in a stable order. */
async function listBookFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name.startsWith(".") || /^readme\.[a-z]+$/i.test(entry.name)) continue;
    const full = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await listBookFiles(full)));
    else if (BOOK_EXTENSIONS.has(extname(entry.name).toLowerCase())) files.push(full);
  }
  return files.sort();
}

async function findCatalogueBook(authorSlug, workSlug) {
  const query =
    `${REST}/ccel_library_books?select=id,title,author,author_slug,work_slug` +
    `&source=eq.ccel&author_slug=eq.${encodeURIComponent(authorSlug)}` +
    `&work_slug=eq.${encodeURIComponent(workSlug)}&limit=1`;
  const response = await fetch(query, { headers });
  if (!response.ok) throw new Error(`Could not read the catalogue (HTTP ${response.status}).`);
  const rows = await response.json();
  return rows[0] || null;
}

async function clearStoredSections(bookId) {
  const response = await fetch(`${REST}/ccel_book_sections?book_id=eq.${bookId}`, {
    method: "DELETE",
    headers,
  });
  if (!response.ok) throw new Error(`Could not clear old sections (HTTP ${response.status}).`);
}

/** Upsert non-empty sections in small batches. */
async function upsertSections(bookId, rows) {
  const storable = rows.filter((row) => textLength(row.html_content) > 0);
  for (const batch of chunks(storable, batchSize)) {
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

async function markImported(book, rows) {
  const response = await fetch(`${REST}/ccel_library_books?id=eq.${book.id}`, {
    method: "PATCH",
    headers: { ...headers, prefer: "return=minimal" },
    body: JSON.stringify({
      sections: rows.map((row) => ({
        slug: row.section_slug,
        title: row.title,
        order: row.section_index,
      })),
      content_source: "local file",
      content_imported_at: new Date().toISOString(),
    }),
  });
  if (!response.ok) throw new Error(`Could not update the catalogue row (HTTP ${response.status}).`);
}

async function importFile(file) {
  const relativePath = relative(booksDir, file);
  const parsed = parseBookFile(relativePath, await readFile(file, "utf8"));

  if (parsed.skipReason) {
    return { status: "skipped", ...parsed, reason: parsed.skipReason };
  }
  if (!parsed.sections.length) {
    return { status: "failed", ...parsed, reason: parsed.emptyReason };
  }

  const label = workLabel(parsed.authorSlug, parsed.workSlug);
  if (wanted.length && !wanted.includes(label)) {
    return { status: "skipped", ...parsed, reason: "not selected by --book" };
  }

  const rows = buildSectionRows(
    parsed.workSlug,
    parsed.sections.map((section) => ({
      title: section.title,
      html: sanitizeCcelHtml(section.html),
    })),
  ).filter((row) => textLength(row.html_content) > 0);

  if (!rows.length) {
    return { status: "failed", ...parsed, reason: "parsed text is empty (no sections with content)" };
  }

  const catalogue = await findCatalogueBook(parsed.authorSlug, parsed.workSlug);
  if (!catalogue) {
    return {
      status: "failed",
      ...parsed,
      reason: `not in the catalogue (author_slug=${parsed.authorSlug}, work_slug=${parsed.workSlug})`,
    };
  }

  if (dryRun) {
    return { status: "imported", ...parsed, book: catalogue, chapters: rows.length, dryRun: true };
  }

  await clearStoredSections(catalogue.id);
  const saved = await upsertSections(catalogue.id, rows);
  await markImported(catalogue, rows);
  return { status: "imported", ...parsed, book: catalogue, chapters: saved };
}

function printReport(report) {
  const line = "─".repeat(64);
  const chapterTotal = report.imported.reduce((sum, entry) => sum + entry.chapters, 0);

  console.log(`\n${line}\nLocal import report\n${line}`);
  console.log(`Imported: ${report.imported.length} file(s), ${chapterTotal} section(s)`);
  for (const entry of report.imported) {
    console.log(
      `  ✔ ${entry.work} — ${entry.chapters} section(s) from ${entry.file} ` +
        `(${entry.license}${entry.source ? `, ${entry.source}` : ""})`,
    );
  }

  console.log(`\nSkipped: ${report.skipped.length} file(s)`);
  for (const entry of report.skipped) {
    console.log(`  - ${entry.file} — ${entry.reason}`);
  }

  console.log(`\nFailed: ${report.failed.length} file(s)`);
  for (const entry of report.failed) {
    console.log(`  ✖ ${entry.file} — ${entry.reason}`);
  }

  console.log(
    `\nTotal: ${report.imported.length} imported, ` +
      `${report.skipped.length} skipped, ${report.failed.length} failed.`,
  );
}

const files = await listBookFiles(booksDir).catch((error) => {
  console.error(`Could not read ${booksDir}: ${error.message}`);
  process.exit(1);
});

if (!files.length) {
  console.log(`No book files found in ${booksDir}.`);
  process.exit(0);
}

const report = { startedAt: new Date().toISOString(), dryRun, imported: [], skipped: [], failed: [] };

for (const file of files) {
  const relativePath = relative(booksDir, file);
  try {
    const result = await importFile(file);
    const entry = {
      file: relativePath,
      work: workLabel(result.authorSlug, result.workSlug),
      title: result.title,
      license: result.license,
      source: result.source,
      reason: result.reason || "",
    };
    if (result.status === "imported") {
      report.imported.push({ ...entry, chapters: result.chapters });
      console.log(`✔ ${entry.work}: ${result.chapters} section(s) from ${relativePath}`);
    } else if (result.status === "skipped") {
      report.skipped.push(entry);
      console.log(`- ${relativePath}: skipped — ${result.reason}`);
    } else {
      report.failed.push(entry);
      console.warn(`✖ ${relativePath}: ${result.reason}`);
    }
  } catch (error) {
    report.failed.push({ file: relativePath, work: "", title: "", reason: error.message });
    console.warn(`✖ ${relativePath}: ${error.message}`);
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
