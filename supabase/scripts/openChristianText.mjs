/**
 * Open, public-domain Christian text sources for the library pipeline.
 *
 * CCEL answers automated requests for uncached chapters with an HTTP 403 bot
 * challenge, so the reader can no longer rely on it. This module resolves a
 * catalogue work to a public-domain text that can be downloaded without a
 * challenge, cleans it, and splits it into chapters:
 *
 *   1. Project Gutenberg — a curated edition for the featured classics, then a
 *      scored search by title and author. Reliable and plain-text.
 *   2. Internet Archive — a fallback for works Gutenberg does not hold.
 *
 * Only public-domain, openly downloadable text is used. When no confident match
 * exists the work is reported as not imported rather than guessed.
 *
 * Everything here is plain Node so the sync script and its tests can use it.
 */

/* global fetch, AbortSignal, setTimeout */

const GUTENBERG_BASE = "https://www.gutenberg.org";
const ARCHIVE_BASE = "https://archive.org";
const REQUEST_HEADERS = {
  "user-agent": "RiseUpBibleChurchLibrary/1.0 (+https://rubcosizweni.com)",
  accept: "text/plain,text/html;q=0.9,*/*;q=0.8",
  "accept-language": "en-US,en;q=0.9",
};
const MAX_TEXT_BYTES = 40 * 1024 * 1024;
const MIN_CONFIDENCE = 0.75;
// Statuses worth retrying: rate limits, timeouts and upstream hiccups.
const TRANSIENT_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const DEFAULT_RETRIES = 3;
const DEFAULT_RETRY_DELAY_MS = 800;
const DEFAULT_REQUEST_INTERVAL_MS = 300;
const MAX_RETRY_WAIT_MS = 30000;
// Gutenberg also hosts audio transcripts, which are not the book's text.
const AUDIO_TRANSCRIPT = /this audio reading of|librivox/i;
const STOP_WORDS = new Set([
  "the", "of", "a", "an", "and", "in", "to", "on", "for", "with", "by",
  "from", "or", "is", "his", "her", "its", "their", "saint", "st",
]);

/** Curated Gutenberg editions for the featured classics (verified by title). */
export const GUTENBERG_EDITIONS = {
  "kempis/imitation": [1653],
  "augustine/confessions": [3296],
  "bunyan/pilgrim": [131],
  "lawrence/practice": [5657],
  "calvin/institutes": [45001, 64392],
};

function decodeEntities(text) {
  return String(text || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
}

/** How well a candidate title/author matches the catalogue work. */
export function matchScore(candidate, wanted) {
  const wantTitle = tokens(wanted.title);
  const candidateTitle = new Set(tokens(candidate.title));
  const titleHit = wantTitle.length
    ? wantTitle.filter((word) => candidateTitle.has(word)).length / wantTitle.length
    : 0;

  const wantAuthor = tokens(wanted.author);
  const candidateAuthor = new Set(tokens(candidate.author));
  const authorHit = wantAuthor.length
    ? wantAuthor.filter((word) => candidateAuthor.has(word)).length / wantAuthor.length
    : 0;

  return { titleHit, authorHit };
}

/** A confident match: most title words and some of the author's. */
export function isConfident(candidate, wanted) {
  const { titleHit, authorHit } = matchScore(candidate, wanted);
  const authorOk = tokens(wanted.author).length === 0 || authorHit >= 0.5;
  return titleHit >= MIN_CONFIDENCE && authorOk;
}

/** A failed source request, carrying what the per-book import report needs. */
export class SourceError extends Error {
  constructor(message, { url = "", status = 0, reason = "", transient = false } = {}) {
    super(message);
    this.name = "SourceError";
    this.url = url;
    this.status = status;
    this.reason = reason || message;
    this.transient = transient;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let nextRequestAt = 0;

/** Keep a short pause between consecutive upstream requests. */
async function spaceRequest(minIntervalMs) {
  const wait = nextRequestAt - Date.now();
  if (wait > 0) await sleep(wait);
  nextRequestAt = Date.now() + minIntervalMs;
}

/**
 * Fetch with a courtesy delay between requests and automatic retries with
 * exponential backoff on transient failures (network errors, timeouts, 429, 5xx).
 */
export async function fetchWithRetry(url, options = {}) {
  const {
    timeout = 40000,
    retries = DEFAULT_RETRIES,
    retryDelayMs = DEFAULT_RETRY_DELAY_MS,
    minIntervalMs = DEFAULT_REQUEST_INTERVAL_MS,
    ...init
  } = options;

  for (let attempt = 0; ; attempt += 1) {
    await spaceRequest(minIntervalMs);
    try {
      const response = await fetch(url, {
        headers: REQUEST_HEADERS,
        redirect: "follow",
        ...init,
        signal: AbortSignal.timeout(timeout),
      });
      if (response.ok) return response;

      const retryAfter = Number(response.headers.get("retry-after") || 0);
      const failure = new SourceError(`HTTP ${response.status} for ${url}`, {
        url,
        status: response.status,
        reason: `HTTP ${response.status} response`,
        transient: TRANSIENT_STATUS.has(response.status),
      });
      if (!failure.transient || attempt >= retries) throw failure;
      const backoff = retryAfter > 0 ? retryAfter * 1000 : retryDelayMs * 2 ** attempt;
      await sleep(Math.min(backoff, MAX_RETRY_WAIT_MS));
    } catch (error) {
      if (error instanceof SourceError) {
        if (error.transient && attempt < retries) {
          await sleep(Math.min(retryDelayMs * 2 ** attempt, MAX_RETRY_WAIT_MS));
          continue;
        }
        throw error;
      }
      const failure = new SourceError(`Request failed for ${url}: ${error.message}`, {
        url,
        reason: error.message || "request failed",
        transient: true,
      });
      if (attempt >= retries) throw failure;
      await sleep(Math.min(retryDelayMs * 2 ** attempt, MAX_RETRY_WAIT_MS));
    }
  }
}

async function fetchText(url, options = {}) {
  const response = await fetchWithRetry(url, options);
  const announced = Number(response.headers.get("content-length") || 0);
  if (announced > MAX_TEXT_BYTES) {
    throw new SourceError(`Response too large for ${url}`, { url, reason: "response too large" });
  }
  const text = await response.text();
  if (text.length > MAX_TEXT_BYTES) {
    throw new SourceError(`Response too large for ${url}`, { url, reason: "response too large" });
  }
  return text;
}

/** Search Gutenberg's catalogue page and return the matching editions. */
export async function searchGutenberg(title, author, requestOptions = {}) {
  const query = [title, author].filter(Boolean).join(" ");
  const url = `${GUTENBERG_BASE}/ebooks/search/?query=${encodeURIComponent(query)}`;
  const html = await fetchText(url, { timeout: 30000, ...requestOptions });
  const results = [];
  const pattern =
    /<a class="link" href="\/ebooks\/(\d+)"[^>]*>[\s\S]*?<span class="title">([\s\S]*?)<\/span>\s*<span class="subtitle">([\s\S]*?)<\/span>/g;
  let match = pattern.exec(html);
  while (match) {
    results.push({
      id: Number(match[1]),
      title: decodeEntities(match[2]),
      author: decodeEntities(match[3]),
    });
    match = pattern.exec(html);
  }
  return results;
}

/**
 * Gutenberg editions for a catalogue work, most likely first.
 *
 * Each candidate is a list of ebook ids: one id for a normal work, several when a
 * work spans volumes that are read in order.
 */
export async function findGutenbergEditions(book, requestOptions = {}) {
  const curated = GUTENBERG_EDITIONS[`${book.author_slug}/${book.work_slug}`];
  if (curated?.length) {
    return [{ ids: curated, label: `Project Gutenberg #${curated.join(", #")}` }];
  }

  const wanted = { title: book.title, author: book.author };
  const seen = new Set();
  const editions = [];
  for (const query of [
    { title: book.title, author: book.author },
    { title: book.title, author: "" },
  ]) {
    let results = [];
    try {
      results = await searchGutenberg(query.title, query.author, requestOptions);
    } catch {
      continue;
    }
    for (const candidate of results) {
      if (seen.has(candidate.id) || !isConfident(candidate, wanted)) continue;
      seen.add(candidate.id);
      editions.push({ ids: [candidate.id], label: `Project Gutenberg #${candidate.id}` });
    }
  }
  return editions.slice(0, 3);
}

/** The public-domain plain text of one Gutenberg ebook. */
export async function downloadGutenbergText(id, requestOptions = {}) {
  const candidates = [
    `${GUTENBERG_BASE}/cache/epub/${id}/pg${id}.txt`,
    `${GUTENBERG_BASE}/cache/epub/${id}/pg${id}.txt.utf-8`,
    `${GUTENBERG_BASE}/files/${id}/${id}-0.txt`,
    `${GUTENBERG_BASE}/files/${id}/${id}-8.txt`,
    `${GUTENBERG_BASE}/files/${id}/${id}.txt`,
  ];
  let lastError = null;
  for (const url of candidates) {
    try {
      const text = await fetchText(url, requestOptions);
      if (text.trim().length > 1000 && !AUDIO_TRANSCRIPT.test(text.slice(0, 4000))) return text;
    } catch (error) {
      lastError = error;
    }
  }
  throw (
    lastError ||
    new SourceError(`Gutenberg ebook #${id} has no readable plain text.`, {
      url: candidates[0],
      reason: "no readable plain text",
    })
  );
}

/** Search the Internet Archive for an openly downloadable text. */
export async function searchArchive(title, author, requestOptions = {}) {
  const terms = [`title:(${String(title || "").replace(/["\\]/g, "")})`];
  if (author) terms.push(`creator:(${String(author).replace(/["\\]/g, "")})`);
  terms.push("mediatype:texts", "access-restricted-item:false");
  const url =
    `${ARCHIVE_BASE}/advancedsearch.php?q=${encodeURIComponent(terms.join(" AND "))}` +
    "&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=creator&rows=10&output=json";
  const data = JSON.parse(await fetchText(url, { timeout: 30000, ...requestOptions }));
  const docs = data?.response?.docs || [];
  const match = docs.find((doc) =>
    isConfident(
      { title: Array.isArray(doc.title) ? doc.title[0] : doc.title, author: arrayFirst(doc.creator) },
      { title, author },
    ),
  );
  return match?.identifier || null;
}

function arrayFirst(value) {
  return Array.isArray(value) ? value[0] : value || "";
}

/** The plain text of an Internet Archive item, when it is downloadable. */
export async function downloadArchiveText(identifier, requestOptions = {}) {
  const meta = JSON.parse(
    await fetchText(`${ARCHIVE_BASE}/metadata/${identifier}`, { timeout: 30000, ...requestOptions }),
  );
  const files = meta?.files || [];
  const file =
    files.find((entry) => /_djvu\.txt$/i.test(entry.name)) ||
    files.find((entry) => /\.txt$/i.test(entry.name) && !/meta|scandata/i.test(entry.name));
  if (!file) throw new Error(`Internet Archive item ${identifier} has no plain text.`);
  return fetchText(`${ARCHIVE_BASE}/download/${identifier}/${encodeURIComponent(file.name)}`, requestOptions);
}

/** Resolve and download one work's public-domain text. */
export async function loadOpenText(book, requestOptions = {}) {
  const failures = [];
  const editions = await findGutenbergEditions(book, requestOptions);
  for (const edition of editions) {
    try {
      const parts = [];
      for (const id of edition.ids) parts.push(await downloadGutenbergText(id, requestOptions));
      return {
        provider: "gutenberg",
        source: edition.label,
        url: `${GUTENBERG_BASE}/ebooks/${edition.ids[0]}`,
        parts,
      };
    } catch (error) {
      // Try the next edition before falling back to the Internet Archive.
      failures.push(error);
    }
  }

  const identifier = await searchArchive(book.title, book.author, requestOptions);
  if (identifier) {
    try {
      return {
        provider: "archive",
        source: `Internet Archive ${identifier}`,
        url: `${ARCHIVE_BASE}/details/${identifier}`,
        parts: [await downloadArchiveText(identifier, requestOptions)],
      };
    } catch (error) {
      failures.push(error);
    }
  }

  const last = failures[failures.length - 1];
  const searchUrl = `${GUTENBERG_BASE}/ebooks/search/?query=${encodeURIComponent(
    [book.title, book.author].filter(Boolean).join(" "),
  )}`;
  throw new SourceError(
    last?.message || `No open public-domain edition found for "${book.title}".`,
    {
      url: last?.url || searchUrl,
      status: last?.status || 0,
      reason: last?.reason || "no open public-domain edition found",
      transient: last?.transient || false,
    },
  );
}

/** Drop the Project Gutenberg licence wrapper and Internet Archive boilerplate. */
export function stripBoilerplate(text, provider = "gutenberg") {
  let clean = String(text || "").replace(/\r\n?/g, "\n");
  if (provider === "gutenberg") {
    const start = clean.search(/\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i);
    if (start >= 0) {
      const after = clean.indexOf("\n", start);
      clean = after >= 0 ? clean.slice(after + 1) : clean.slice(start);
    }
    const end = clean.search(/\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i);
    if (end >= 0) clean = clean.slice(0, end);
  }
  return clean.replace(/\n{4,}/g, "\n\n\n").trim();
}

const HEADING =
  /^(CHAPTER|CHAP\.|BOOK|PART|SECTION|LETTER|SERMON|MEDITATION|DISCOURSE|ADDRESS|ESSAY|LECTURE|TREATISE)\s+([IVXLCDM]+|\d+)\b[.:—-]?\s*(.*)$/i;

function cleanHeadingLine(line) {
  return line.replace(/\s+/g, " ").replace(/[.:—-]+$/, "").trim();
}

/** Chapter headings, ignoring a table of contents at the front of the text. */
export function findHeadings(lines) {
  const candidates = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line || line.length > 110) continue;
    if (!HEADING.test(line)) continue;
    candidates.push(index);
  }

  // A dense run of headings near the front is a table of contents, not chapters.
  const body = [];
  let runStart = 0;
  while (runStart < candidates.length) {
    let runEnd = runStart;
    while (runEnd + 1 < candidates.length && candidates[runEnd + 1] - candidates[runEnd] <= 1) {
      runEnd += 1;
    }
    const isToc = runEnd - runStart >= 2 && candidates[runStart] < lines.length * 0.2;
    if (!isToc) for (let i = runStart; i <= runEnd; i += 1) body.push(candidates[i]);
    runStart = runEnd + 1;
  }
  return body;
}

/** A chapter's title: the heading plus a following short title line, if any. */
function headingTitle(lines, index) {
  let heading = cleanHeadingLine(lines[index]);
  let cursor = index + 1;

  // A heading that wrapped onto the next line continues in lower case there.
  const immediate = cursor < lines.length ? lines[cursor].trim() : "";
  if (immediate && immediate.length <= 50 && /^[a-z]/.test(immediate)) {
    heading = cleanHeadingLine(`${heading} ${immediate}`);
    cursor += 1;
  }

  let next = cursor;
  while (next < lines.length && !lines[next].trim()) next += 1;
  const following = next < lines.length ? lines[next].trim() : "";
  const isTitleLine =
    following &&
    following.length <= 90 &&
    !HEADING.test(following) &&
    !/[.!?]$/.test(following) &&
    /^[A-Z0-9"“']/.test(following);

  let title = heading;
  let bodyStart = cursor;
  if (isTitleLine) {
    title = `${heading} — ${cleanHeadingLine(following)}`;
    bodyStart = next + 1;
    // The subtitle itself can wrap onto the next lower-case line.
    const continuation = bodyStart < lines.length ? lines[bodyStart].trim() : "";
    if (continuation && continuation.length <= 50 && /^[a-z]/.test(continuation)) {
      title = `${title} ${continuation}`.replace(/\s+/g, " ").trim();
      bodyStart += 1;
    }
  }
  return { title, bodyStart };
}

function paragraphHtml(block) {
  const text = block.replace(/\s*\n\s*/g, " ").trim();
  if (!text) return "";
  return `<p>${text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    // Gutenberg marks italics with underscores.
    .replace(/_([^_\s][^_]{0,200}?)_/g, "<em>$1</em>")}</p>`;
}

function blocksToHtml(blocks) {
  return blocks.map(paragraphHtml).filter(Boolean).join("");
}

function textLength(html) {
  return String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length;
}

/** Split continuous prose into readable parts at paragraph boundaries. */
function chunkBlocks(blocks, targetChars = 16000) {
  const chunks = [];
  let current = [];
  let size = 0;
  for (const block of blocks) {
    const length = block.length;
    if (size && size + length > targetChars) {
      chunks.push(current);
      current = [];
      size = 0;
    }
    current.push(block);
    size += length;
  }
  if (current.length) chunks.push(current);
  return chunks;
}

/**
 * Turn one work's plain text into clean chapter sections.
 *
 * Uses detected chapter/book headings when the text has them; otherwise splits
 * continuous prose into parts so no single section is enormous.
 */
export function splitIntoChapters(text, fallbackTitle = "Full text") {
  const lines = stripBoilerplate(text).split("\n");
  const headings = findHeadings(lines);
  const chapters = [];

  if (headings.length >= 2) {
    headings.forEach((index, order) => {
      const { title, bodyStart } = headingTitle(lines, index);
      const end = headings[order + 1] ?? lines.length;
      const body = lines.slice(bodyStart, end).join("\n");
      const blocks = body.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
      const html = `<h3>${title
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")}</h3>${blocksToHtml(blocks)}`;
      if (textLength(html) >= 200) chapters.push({ title, html });
    });
  }

  if (chapters.length >= 2) return chapters;

  // Continuous text: split into parts at paragraph boundaries.
  const blocks = lines.join("\n").split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  const chunks = chunkBlocks(blocks);
  return chunks.map((chunk, index) => ({
    title: chunks.length > 1 ? `${fallbackTitle} — Part ${index + 1}` : fallbackTitle,
    html: blocksToHtml(chunk),
  }));
}

/** Clean, ordered rows ready for `ccel_book_sections`. */
export function buildSectionRows(workSlug, chapters) {
  return chapters
    .filter((chapter) => textLength(chapter.html) > 0)
    .map((chapter, index) => ({
      section_slug: `${workSlug}.${index + 1}`,
      section_index: index + 1,
      title: chapter.title || `Part ${index + 1}`,
      html_content: chapter.html,
    }));
}
