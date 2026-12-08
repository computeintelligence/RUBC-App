/**
 * Sync the Christian classics catalogue into Supabase (`ccel_library_books`).
 *
 * CCEL has no JSON catalogue: its complete list of works lives on the author
 * index page (https://www.ccel.org/index/author). This script reads that page,
 * derives one row per work — author, title, era category and the CCEL slugs the
 * reader needs — inserts the works that are missing and refreshes the metadata of
 * the ones already there.
 *
 * It is safe to re-run: church uploads (`source = 'church'`) are never touched,
 * and a work's `sections`, description and featured flag are left as they are.
 *
 * Usage (from the repository root, with the app's Supabase credentials):
 *
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 *     node supabase/scripts/sync-ccel-catalogue.mjs
 */

/* global process, console, fetch, AbortSignal */

const INDEX_URL = "https://www.ccel.org/index/author";
const USER_AGENT = "RiseUpBibleChurchLibrary/1.0 (+https://rubcosizweni.com)";
const BATCH = 100;
const CONCURRENCY = 6;

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");
  process.exit(1);
}

const ENTITY = `${SUPABASE_URL}/rest/v1/ccel_library_books`;
const headers = {
  apikey: SERVICE_KEY,
  authorization: `Bearer ${SERVICE_KEY}`,
  "content-type": "application/json",
};

function decode(text) {
  return String(text || "")
    // Numeric entities (&#039;, &#8217; …) come straight from the index page.
    .replace(/&#x([0-9a-f]+);/gi, (match, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (match, code) => String.fromCodePoint(Number(code)))
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The era a work belongs to, from the dates beside its author's name. */
function eraFor(name) {
  const years = String(name).match(/\b\d{3,4}\b/g) || [];
  if (!years.length) return "Christian classic";
  const last = Math.max(...years.map(Number));
  if (last <= 600) return "Church Fathers";
  if (last <= 1500) return "Medieval";
  if (last <= 1800) return "Reformation";
  return "Modern";
}

function isCommentary(title) {
  return /commentar|exposition|expository|annotations?\b|\bnotes\b|homil/i.test(title);
}

async function readIndex() {
  const response = await fetch(INDEX_URL, {
    headers: { accept: "text/html", "user-agent": USER_AGENT },
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error(`CCEL author index responded ${response.status}`);
  return response.text();
}

/** One row per work: { author_slug, work_slug, title, author, category, ... }. */
function parseCatalogue(html) {
  const blocks = String(html).split('<h5 class="browse_author_name">').slice(1);
  const rows = [];
  const seen = new Set();

  for (const block of blocks) {
    // The dates sit in the link's visible text, e.g. "Augustine, Saint (354-430)".
    const authorMatch = block.match(/title="View works by [^"]*"[^>]*>([\s\S]*?)<\/a>/);
    const rawName = authorMatch ? decode(authorMatch[1]) : "";
    const displayName = rawName.replace(/\s*\([^)]*\)\s*$/, "").replace(/\(\d+ classics\)/i, "").trim();
    const category = eraFor(rawName);

    const linkPattern = /href=\s*"(?:https?:\/\/ccel\.org)?\/ccel\/([^/"]+)\/([^"/]+)"\s*>([\s\S]*?)<\/a>/g;
    let match = linkPattern.exec(block);
    while (match) {
      const authorSlug = match[1];
      const workSlug = match[2];
      const title = decode(match[3]);
      const key = `${authorSlug}/${workSlug}`;
      if (title && !title.startsWith("[") && !seen.has(key)) {
        seen.add(key);
        rows.push({
          source: "ccel",
          title,
          author: displayName || "Unknown author",
          category,
          author_slug: authorSlug,
          work_slug: workSlug,
          base_url: `https://www.ccel.org/ccel/${authorSlug}/${workSlug}`,
          is_commentary: isCommentary(title),
        });
      }
      match = linkPattern.exec(block);
    }
  }

  return rows;
}

async function existingWorks() {
  const rows = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const url = `${ENTITY}?select=id,author_slug,work_slug,title,author,category,is_commentary&source=eq.ccel`;
    const response = await fetch(url, {
      headers: { ...headers, range: `${offset}-${offset + pageSize - 1}` },
    });
    if (!response.ok) throw new Error(`Reading the catalogue failed (${response.status})`);
    const page = await response.json();
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return new Map(rows.map((row) => [`${row.author_slug}/${row.work_slug}`, row]));
}

async function insert(rows) {
  const response = await fetch(ENTITY, {
    method: "POST",
    headers: { ...headers, prefer: "return=minimal" },
    body: JSON.stringify(rows),
  });
  if (!response.ok) throw new Error(`Insert failed (${response.status}): ${await response.text()}`);
}

async function update(id, patch) {
  const response = await fetch(`${ENTITY}?id=eq.${id}`, {
    method: "PATCH",
    headers: { ...headers, prefer: "return=minimal" },
    body: JSON.stringify(patch),
  });
  if (!response.ok) throw new Error(`Update failed (${response.status}): ${await response.text()}`);
}

async function runPool(tasks) {
  let cursor = 0;
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (cursor < tasks.length) {
      const task = tasks[cursor];
      cursor += 1;
      await task();
    }
  });
  await Promise.all(workers);
}

const html = await readIndex();
const catalogue = parseCatalogue(html);
const known = await existingWorks();

const fresh = catalogue.filter((row) => !known.has(`${row.author_slug}/${row.work_slug}`));
const stale = catalogue.filter((row) => {
  const current = known.get(`${row.author_slug}/${row.work_slug}`);
  if (!current) return false;
  return (
    current.category !== row.category ||
    current.is_commentary !== row.is_commentary ||
    current.title !== row.title ||
    current.author !== row.author
  );
});

console.log(`CCEL works found: ${catalogue.length} — new: ${fresh.length}, metadata to refresh: ${stale.length}`);

for (let index = 0; index < fresh.length; index += BATCH) {
  await insert(fresh.slice(index, index + BATCH));
  console.log(`Inserted ${Math.min(index + BATCH, fresh.length)} / ${fresh.length}`);
}

let done = 0;
await runPool(
  stale.map((row) => async () => {
    const current = known.get(`${row.author_slug}/${row.work_slug}`);
    await update(current.id, {
      title: row.title,
      author: row.author,
      category: row.category,
      is_commentary: row.is_commentary,
    });
    done += 1;
    if (done % 200 === 0) console.log(`Refreshed ${done} / ${stale.length}`);
  }),
);

console.log(`Catalogue sync complete — ${fresh.length} added, ${done} refreshed.`);
