/* global Deno */
// Supabase Edge Function: fetch-ccel-section
//
// CCEL sends no CORS headers, so the browser cannot read a section directly.
// This function fetches one public section from CCEL, strips scripts, styles,
// navigation chrome and every attribute except safe links, and returns the
// clean HTML fragment as JSON.
//
// CCEL serves a section three ways, and they do not always agree:
//
//   1. `{section}.html?html=true` — the reader fragment, which is what the page
//      shows, but some pages answer with an error page instead;
//   2. `{section}.html` — the full page, whose `.book-content` block holds the
//      same text when the fragment endpoint fails;
//   3. the work's ThML source (`{version}.xml`), which holds the whole volume.
//
// The function walks those in order, so a member never lands on a blank page.
//
// Deployed with verify_jwt = false: the upstream content is public. The function
// reads and writes its section cache in Supabase and fetches public text from CCEL.

const DEFAULT_CCEL_BASE_URL = "https://www.ccel.org";
const configuredCcelBase = new URL(Deno.env.get("CCEL_BASE_URL") || DEFAULT_CCEL_BASE_URL);
if (
  configuredCcelBase.protocol !== "https:" ||
  configuredCcelBase.username ||
  configuredCcelBase.password ||
  configuredCcelBase.pathname !== "/" ||
  configuredCcelBase.search ||
  configuredCcelBase.hash
) {
  throw new Error("CCEL_BASE_URL must be an HTTPS origin for CCEL or an authorized mirror.");
}
const CCEL_BASE_URL = configuredCcelBase.origin;
const SLUG = /^(?!.*\.\.)[A-Za-z0-9._-]{1,120}$/;
const MAX_BYTES = 24 * 1024 * 1024;
const THIN_TEXT = 400;
// A whole volume is not a section: past this size the reader offers the work's
// sub-sections instead of one huge page.
const MAX_FRAGMENT = 400 * 1024;
// Whole-Bible sets (Matthew Henry's volumes, Schaff) are ~10 MB: too slow to pull
// per page, so those keep their section list instead.
const MAX_XML_BYTES = 4 * 1024 * 1024;
const REQUEST_HEADERS = {
  "user-agent": "RiseUpBibleChurchLibrary/1.0 (+https://rubcosizweni.com)",
  accept: "text/html,application/xhtml+xml,application/xml,text/plain;q=0.9,*/*;q=0.8",
  "accept-language": "en-US,en;q=0.9",
};
// How much of a failed upstream body to quote back in the 502 message.
const SNIPPET_CHARS = 150;
const NO_READER = /there does not appear to be a reader compatible version/i;
// CCEL answers a missing or broken page with its own error page (HTTP 200), which
// must never be shown as a chapter.
const ERROR_PAGE =
  /Error\s*-\s*Christian Classics Ethereal Library|Something went wrong|VIEWNAME is \d+|page (?:could not be found|not found)/i;

// Stored chapters. CCEL answers this function with HTTP 403 (its "Establishing a
// secure connection" challenge), so a section already saved in
// `ccel_book_sections` is served from Supabase and never depends on CCEL being
// reachable. The service role bypasses RLS; members only read.
const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const REST = `${SUPABASE_URL}/rest/v1`;

function ccelUrl(path) {
  return new URL(path, `${CCEL_BASE_URL}/`).toString();
}

function restHeaders(extra = {}) {
  return { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}`, ...extra };
}

/** The catalogue row a section belongs to, with its place in the contents. */
async function findBook(author, work, section) {
  if (!SUPABASE_URL || !SERVICE_KEY) return null;
  try {
    const query =
      `${REST}/ccel_library_books?select=id,sections&author_slug=eq.${encodeURIComponent(author)}` +
      `&work_slug=eq.${encodeURIComponent(work)}&limit=1`;
    const response = await fetch(query, { headers: restHeaders() });
    if (!response.ok) return null;
    const rows = await response.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row?.id) return null;
    const contents = Array.isArray(row.sections) ? row.sections : [];
    const meta = contents.find((entry) => entry?.slug === section);
    return {
      id: row.id,
      index: Number(meta?.order) || 0,
      title: meta?.title || section,
      totalSections: contents.length,
    };
  } catch {
    return null;
  }
}

/** A chapter saved earlier, which spares CCEL a live request entirely. */
async function storedSection(bookId, section) {
  if (!bookId) return "";
  try {
    const query =
      `${REST}/ccel_book_sections?select=html_content&book_id=eq.${encodeURIComponent(bookId)}` +
      `&section_slug=eq.${encodeURIComponent(section)}&limit=1`;
    const response = await fetch(query, { headers: restHeaders() });
    if (!response.ok) return "";
    const rows = await response.json();
    return (Array.isArray(rows) && rows[0]?.html_content) || "";
  } catch {
    return "";
  }
}

/** The number of sections already saved for a work, when PostgREST can report it. */
async function storedSectionCount(bookId) {
  if (!bookId) return null;
  try {
    const query = `${REST}/ccel_book_sections?select=id&book_id=eq.${encodeURIComponent(bookId)}`;
    const response = await fetch(query, {
      method: "HEAD",
      headers: restHeaders({
        prefer: "count=exact",
        "range-unit": "items",
        range: "0-0",
      }),
    });
    if (!response.ok) return null;
    const total = response.headers.get("content-range")?.split("/").pop();
    return total && total !== "*" && Number.isFinite(Number(total)) ? Number(total) : null;
  } catch {
    return null;
  }
}

/** Remember a live chapter so the next reader does not need CCEL at all. */
async function storeSection(book, section, html) {
  if (!book?.id || !html) return;
  try {
    await fetch(`${REST}/ccel_book_sections?on_conflict=book_id,section_slug`, {
      method: "POST",
      headers: restHeaders({
        "content-type": "application/json",
        prefer: "resolution=merge-duplicates,return=minimal",
      }),
      body: JSON.stringify({
        book_id: book.id,
        section_slug: section,
        section_index: book.index,
        title: book.title,
        html_content: html,
        updated_at: new Date().toISOString(),
      }),
    });
  } catch {
    // Best effort: the reader already has the text.
  }
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "authorization, apikey, content-type",
};

const ALLOWED_TAGS = new Set([
  "p", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "em", "strong",
  "i", "b", "br", "hr", "ul", "ol", "li", "sup", "sub", "span", "a", "div",
]);

const DROP_WITH_CONTENT =
  /<(script|style|iframe|object|embed|form|select|textarea|svg|math|link|meta|base)\b[^>]*>[\s\S]*?<\/\1>/gi;
const DROP_VOID =
  /<(script|style|iframe|object|embed|form|input|button|select|textarea|svg|math|link|meta|base|img)\b[^>]*\/?>/gi;
const NAVBAR = /<table[^>]*class="[^"]*book_navbar[^"]*"[\s\S]*?<\/table>/gi;

function safeHref(attrs) {
  const doubleQuoted = attrs.match(/href\s*=\s*"([^"]*)"/i);
  const singleQuoted = attrs.match(/href\s*=\s*'([^']*)'/i);
  const href = (doubleQuoted && doubleQuoted[1]) || (singleQuoted && singleQuoted[1]) || "";
  return /^https?:\/\//i.test(href) ? href.replace(/"/g, "&quot;") : null;
}

function sanitizeCcelHtml(html) {
  let clean = String(html || "");
  clean = clean.replace(/<!--[\s\S]*?-->/g, " ");
  clean = clean.replace(DROP_WITH_CONTENT, " ");
  clean = clean.replace(DROP_VOID, " ");
  clean = clean.replace(NAVBAR, " ");
  clean = clean.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (match, rawTag, attrs) => {
    const tag = String(rawTag).toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return " ";
    if (match.startsWith("</")) return `</${tag}>`;
    if (tag === "br" || tag === "hr") return `<${tag}>`;
    if (tag === "a") {
      const href = safeHref(attrs);
      return href ? `<a href="${href}" target="_blank" rel="noopener noreferrer">` : "<a>";
    }
    return `<${tag}>`;
  });
  clean = clean.replace(/<a>\s*<\/a>/gi, " ");
  clean = clean.replace(/[ \t\r\n]+/g, " ");
  clean = clean.replace(/>\s+</g, "> <").trim();
  return clean;
}

function textLength(html) {
  return String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length;
}

/** Keep only the reading pane of a CCEL section page, if it has one. */
function extractContent(html) {
  const source = String(html || "");
  const start = source.search(/<div[^>]*class="[^"]*\bbook-content\b[^"]*"/i);
  if (start < 0) return "";
  const after = source.slice(start);
  const end = after.search(/<table[^>]*class="[^"]*book_navbar/i);
  return end > 0 ? after.slice(0, end) : after;
}

/** ThML markup (the work's source XML) turned into the HTML subset we allow. */
function thmlToHtml(xml) {
  return String(xml || "")
    .replace(/<\?xml[\s\S]*?\?>/gi, " ")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(pb|scripCom)\b[^>]*\/?>/gi, " ")
    .replace(/<div([2-6])\b[^>]*\btitle="([^"]*)"[^>]*>/gi, (match, level, title) => {
      const tag = `h${Math.min(6, Number(level) + 1)}`;
      return `<${tag}>${title}</${tag}><div>`;
    })
    .replace(/<\/div[2-6]>/gi, "</div>")
    .replace(/<div1\b[^>]*>/gi, "<div>")
    .replace(/<\/div1>/gi, "</div>")
    .replace(/<q\b[^>]*>/gi, "<blockquote>")
    .replace(/<\/q>/gi, "</blockquote>")
    .replace(/<(scripture|note|scripRef|foreign|gloss|term)\b[^>]*>/gi, "<span>")
    .replace(/<\/(scripture|note|scripRef|foreign|gloss|term)>/gi, "</span>")
    .replace(/<td\b[^>]*>/gi, " ")
    .replace(/<\/td>/gi, " ")
    .replace(/<tr\b[^>]*>/gi, "<p>")
    .replace(/<\/tr>/gi, "</p>");
}

function snippetOf(body) {
  return String(body || "").replace(/\s+/g, " ").trim().slice(0, SNIPPET_CHARS);
}

/**
 * Fetch one upstream URL. Every attempt is recorded in `attempts` (URL, HTTP
 * status, a short body snippet) so a total failure can report what CCEL
 * actually answered instead of a bare "no readable text".
 */
async function fetchText(url, attempts) {
  try {
    const response = await fetch(url, {
      headers: REQUEST_HEADERS,
      redirect: "follow",
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok) {
      let body = "";
      try {
        body = await response.text();
      } catch {
        // A broken error body is fine: the status is the useful part.
      }
      attempts.push({ url, status: response.status, snippet: snippetOf(body) });
      return "";
    }
    const announced = Number(response.headers.get("content-length") || 0);
    if (announced > MAX_BYTES) {
      attempts.push({ url, status: response.status, snippet: "Response body too large." });
      return "";
    }
    const text = await response.text();
    if (text.length > MAX_BYTES) {
      attempts.push({ url, status: response.status, snippet: "Response body too large." });
      return "";
    }
    // Recorded too: a 200 that carries an error page is just as telling.
    attempts.push({
      url,
      status: response.status,
      snippet: snippetOf(text.replace(/<[^>]+>/g, " ")),
    });
    return text;
  } catch (error) {
    attempts.push({
      url,
      status: 0,
      snippet: snippetOf(error && error.message ? error.message : error),
    });
    return "";
  }
}

/** The work's XML source, used when neither section page can be read. */
async function fromWorkXml(author, work, section, attempts) {
  const parts = String(section).split(".");
  const version = parts[0];
  const rest = parts.slice(1);
  const candidates = [
    ccelUrl(`/ccel/${author}/${work}/files/${work}.xml`),
    ccelUrl(`/ccel/${author}/${work}.xml`),
  ];
  if (version && version !== work) {
    candidates.push(ccelUrl(`/ccel/s/${author}/${version}.xml`));
  }

  for (const url of candidates) {
    const xml = await fetchText(url, attempts);
    if (!xml || (!xml.startsWith("<?xml") && !xml.includes("<ThML"))) continue;

    // The section's root element is the first id below the volume's own name.
    const rootId = rest[0] || work;
    if (!SLUG.test(rootId)) continue;

    const open = new RegExp(`<div1\\b[^>]*\\bid="${rootId}"`, "i");
    const match = open.exec(xml);
    if (!match) continue;

    const end = xml.indexOf("</div1>", match.index);
    const fragment = end > 0 ? xml.slice(match.index, end + 7) : xml.slice(match.index);
    if (fragment.length > MAX_FRAGMENT * 4) continue;
    const html = sanitizeCcelHtml(thmlToHtml(fragment));
    if (html && html.length <= MAX_FRAGMENT) return html;
  }
  return "";
}

/**
 * The section's HTML: the reader fragment first, then the full page's reading
 * pane, then the volume source.
 */
async function readSection(author, work, section) {
  const attempts = [];
  const base = ccelUrl(`/ccel/${author}/${work}/${section}.html`);

  const fragment = await fetchText(`${base}?html=true`, attempts);
  if (fragment && !NO_READER.test(fragment) && !ERROR_PAGE.test(fragment)) {
    const html = sanitizeCcelHtml(fragment);
    if (textLength(html) >= THIN_TEXT) return { html, attempts };
  }

  const page = await fetchText(base, attempts);
  if (page && !NO_READER.test(page) && !ERROR_PAGE.test(page)) {
    const html = sanitizeCcelHtml(extractContent(page));
    if (textLength(html) >= THIN_TEXT) return { html, attempts };
  }

  const xml = await fromWorkXml(author, work, section, attempts);
  if (xml) return { html: xml, attempts };

  // A heading-only section (a chapter the volume splits into parts): the reader
  // shows its sub-sections, so return the heading rather than an error.
  if (fragment && !NO_READER.test(fragment) && !ERROR_PAGE.test(fragment)) {
    const html = sanitizeCcelHtml(fragment);
    if (textLength(html) > 0) return { html, attempts };
  }
  if (page && !NO_READER.test(page) && !ERROR_PAGE.test(page)) {
    const html = sanitizeCcelHtml(extractContent(page));
    if (textLength(html) > 0) return { html, attempts };
  }
  return { html: "", attempts };
}

/** Every upstream answer, so a 502 shows what CCEL actually returned. */
function describeAttempts(attempts) {
  if (!attempts.length) return "no request reached ccel.org.";
  return attempts
    .map((attempt) => {
      const status = attempt.status ? `HTTP ${attempt.status}` : "request failed";
      const body = attempt.snippet ? ` "${attempt.snippet}"` : "";
      return `${attempt.url} → ${status}${body}`;
    })
    .join("; ");
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS,
      "content-type": "application/json; charset=utf-8",
      // A failure must never be cached and replayed as the chapter's text.
      "cache-control": status >= 400 ? "no-store" : "public, max-age=86400",
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "GET") return json({ error: "Method not allowed." }, 405);

  const url = new URL(req.url);
  const author = url.searchParams.get("author") || "";
  const work = url.searchParams.get("work") || "";
  const section = url.searchParams.get("section") || "";

  if (![author, work, section].every((part) => SLUG.test(part))) {
    return json({ error: "A valid author, work and section are required." }, 400);
  }

  const book = await findBook(author, work, section);
  const stored = await storedSection(book?.id, section);
  if (stored) return json({ html: stored, source: "stored" });

  const { html, attempts } = await readSection(author, work, section);
  if (html) {
    await storeSection(book, section, html);
    return json({ html, source: ccelUrl(`/ccel/${author}/${work}/${section}.html`) });
  }

  const blocked = attempts.some((attempt) => attempt.status === 403);
  const cachedCount = blocked ? await storedSectionCount(book?.id) : null;
  const totalSections = book?.totalSections || null;
  const cacheStatus =
    cachedCount === null
      ? "The number of cached sections could not be checked."
      : totalSections
        ? `${cachedCount} of ${totalSections} sections for this work are cached.`
        : `${cachedCount} section(s) for this work are cached.`;
  const error = blocked
    ? `CCEL is currently blocking requests for uncached sections (HTTP 403). ${cacheStatus} ` +
      (cachedCount > 0
        ? "Try another section that may already be cached, or try again later."
        : "No section text is available from the cache yet; please try again later.")
    : `CCEL returned no readable text for this section (reader page, full page and source all failed). Upstream: ${describeAttempts(attempts)}`;

  return json(
    {
      error,
      ...(blocked ? { cache: { cached: cachedCount, total: totalSections } } : {}),
      upstream: attempts.map((attempt) => ({
        url: attempt.url,
        status: attempt.status,
        body: attempt.snippet,
      })),
      author,
      work,
      section,
    },
    502,
  );
});
