/**
 * Local, offline book files for the library pipeline.
 *
 * The importer reads Markdown or plain-text books that already sit on disk (for
 * example a Christian Open Library download) instead of scraping websites, so
 * there are no live requests, HTTP 403 challenges or timeouts.
 *
 * A file starts with a small front-matter block:
 *
 *   ---
 *   title: The Imitation of Christ
 *   author: Thomas a Kempis
 *   author_slug: kempis
 *   work_slug: imitation
 *   license: Public domain
 *   source: Christian Open Library
 *   ---
 *
 * Only files whose license — and declared source — the app may republish are
 * imported; anything else is skipped with a reason. The body is split at
 * Markdown headings (or at CHAPTER/BOOK/PART headings in plain text), and only
 * sections with real text become rows.
 */

import { splitIntoChapters } from "./openChristianText.mjs";

const MIN_SECTION_CHARS = 100;

/**
 * Licenses the church app may republish. Anything else — including Creative
 * Commons variants that restrict commercial use or derivatives — is skipped.
 */
export const ALLOWED_LICENSES = [
  { label: "public domain", test: /\bpublic[\s-]*domain\b/i },
  { label: "CC0", test: /\bcc[\s-]*0\b|\bcreative commons zero\b/i },
  {
    label: "CC BY",
    test: /\bcc[\s-]*by(?:[\s-]*sa)?\b(?![\s-]*(?:nc|nd))|\bcreative commons attribution\b/i,
  },
];

/** Sources whose files the church app is allowed to use. */
export const ALLOWED_SOURCES = [
  /christian\s*open\s*library/i,
  /project\s*gutenberg/i,
  /internet\s*archive/i,
  /public\s*domain/i,
];

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inlineMarkdown(text) {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/__([^_]+)__/g, "<strong>$1</strong>")
    .replace(/(^|[\s(])_([^_]+)_(?=[\s).,;:!?]|$)/g, "$1<em>$2</em>")
    .replace(/(^|[\s(])\*([^*]+)\*(?=[\s).,;:!?]|$)/g, "$1<em>$2</em>");
}

function textLength(text) {
  return String(text || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length;
}

/** Blank-line-separated prose to safe paragraph HTML. */
export function paragraphsToHtml(body) {
  return String(body || "")
    .split(/\n\s*\n/)
    .map((block) => block.replace(/\s*\n\s*/g, " ").trim())
    .filter(Boolean)
    .map((block) => `<p>${inlineMarkdown(block)}</p>`)
    .join("");
}

/** Read the `---` front-matter block, if the file has one. */
export function parseFrontMatter(raw) {
  const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(String(raw || ""));
  if (!match) return { meta: {}, body: String(raw || "") };

  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const separator = line.indexOf(":");
    if (separator < 1) continue;
    const key = line.slice(0, separator).trim().toLowerCase();
    const value = line
      .slice(separator + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
    if (key && value) meta[key] = value;
  }
  return { meta, body: String(raw || "").slice(match[0].length).replace(/^(?:[ \t]*\r?\n)+/, "") };
}

/**
 * May the app republish a file with this metadata? Returns the license label,
 * or the reason it must be skipped.
 */
export function licenseDecision(meta) {
  const license = String(meta?.license || "").trim();
  if (!license) return { allowed: false, reason: "no license declared" };

  const match = ALLOWED_LICENSES.find((entry) => entry.test.test(license));
  if (!match) return { allowed: false, reason: `license not allowed (${license})` };

  const source = String(meta?.source || "").trim();
  if (source && !ALLOWED_SOURCES.some((pattern) => pattern.test(source))) {
    return { allowed: false, reason: `source not allowed (${source})` };
  }

  return { allowed: true, license: match.label, source };
}

/** Split Markdown at its chapter-level headings, skipping a table of contents. */
export function splitMarkdownSections(body) {
  const lines = String(body || "").replace(/\r\n?/g, "\n").split("\n");
  const headings = [];
  lines.forEach((line, index) => {
    const match = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line.trim());
    if (match) headings.push({ index, level: match[1].length, title: match[2].trim() });
  });
  if (headings.length < 2) return [];

  // The chapter level is the one used most often, so a single `# Book title`
  // above `## Chapter` headings does not collapse the book into one section.
  const counts = new Map();
  for (const heading of headings) counts.set(heading.level, (counts.get(heading.level) || 0) + 1);
  const level = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
  const chapterHeadings = headings.filter((heading) => heading.level === level);

  const sections = [];
  chapterHeadings.forEach((heading, order) => {
    const end = chapterHeadings[order + 1]?.index ?? lines.length;
    const sectionBody = lines.slice(heading.index + 1, end).join("\n").trim();
    if (textLength(sectionBody) < MIN_SECTION_CHARS) return;
    sections.push({
      title: heading.title,
      html: `<h3>${escapeHtml(heading.title)}</h3>${paragraphsToHtml(sectionBody)}`,
    });
  });
  return sections;
}

/** Sections for one file body: Markdown headings, then plain-text chapters. */
export function splitBookSections(body, { title = "Full text", markdown = true } = {}) {
  if (markdown) {
    const sections = splitMarkdownSections(body);
    if (sections.length) return sections;
  } else {
    const sections = splitIntoChapters(body, title);
    if (sections.length) return sections;
  }

  // No usable headings: keep the whole file as one section when it has text.
  if (textLength(body) < MIN_SECTION_CHARS) return [];
  return [
    {
      title: title || "Full text",
      html: `<h3>${escapeHtml(title || "Full text")}</h3>${paragraphsToHtml(body)}`,
    },
  ];
}

function slugsFromPath(relativePath, meta) {
  const parts = String(relativePath || "")
    .split(/[\\/]/)
    .filter(Boolean);
  const base = (parts.pop() || "").replace(/\.[^.]+$/, "");
  return {
    authorSlug: String(meta.author_slug || parts[0] || "").trim(),
    workSlug: String(meta.work_slug || base || "").trim(),
  };
}

/**
 * Parse one local book file.
 *
 * `relativePath` is the file's path inside the books folder; a file at
 * `kempis/imitation.md` gets `kempis`/`imitation` when the front matter does
 * not name them.
 */
export function parseBookFile(relativePath, raw) {
  const extension = (/\.([a-z]+)$/i.exec(relativePath || "")?.[1] || "").toLowerCase();
  const markdown = extension !== "txt" && extension !== "text";
  const { meta, body } = parseFrontMatter(raw);
  const { authorSlug, workSlug } = slugsFromPath(relativePath, meta);
  const title = String(meta.title || workSlug || "").trim();
  const decision = licenseDecision(meta);

  const book = {
    authorSlug,
    workSlug,
    title,
    author: String(meta.author || "").trim(),
    license: decision.license || String(meta.license || "").trim(),
    source: decision.source || String(meta.source || "").trim(),
    sections: [],
    skipReason: "",
    emptyReason: "",
  };

  if (!decision.allowed) {
    book.skipReason = decision.reason;
    return book;
  }
  if (!authorSlug || !workSlug) {
    book.skipReason = "author_slug or work_slug missing";
    return book;
  }

  book.sections = splitBookSections(body, { title, markdown });
  if (!book.sections.length) {
    book.emptyReason = "parsed text is empty (no sections with content)";
  }
  return book;
}
