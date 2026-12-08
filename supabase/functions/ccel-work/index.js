/* global Deno */
// Supabase Edge Function: ccel-work
//
// The catalogue lists every CCEL work, but each work's table of contents lives on
// its own CCEL page, which the browser cannot read (no CORS headers). This
// function resolves the work's sections and returns them as JSON.
//
// Not every work keeps its contents on `{work}.toc.html`:
//
//   * works printed inside a larger volume (the Ante-Nicene / Nicene fathers)
//     list their sections under the volume's contents page with the volume's own
//     slug prefixes (`anf01.ix.ii`), so the work's opening section is used to
//     pick that work's subtree out of the volume contents;
//   * a few works have no readable HTML of their own but open on another edition
//     of the same text, which is where the opening section points.
//
// The response carries the author/work the sections actually live under, so the
// section function reads them from the right path.
//
// Deployed with verify_jwt = false: the upstream content is public.

const ALLOWED_HOST = "www.ccel.org";
const SLUG = /^(?!.*\.\.)[A-Za-z0-9._-]{1,120}$/;
const MAX_SECTIONS = 2000;
const NO_READER = /there does not appear to be a reader compatible version/i;
// CCEL's own error page, served with HTTP 200 for a missing or broken section.
const ERROR_PAGE =
  /Error\s*-\s*Christian Classics Ethereal Library|Something went wrong|VIEWNAME is \d+|page (?:could not be found|not found)/i;
const SKIP_NAME = /^(toc|index|Page_|copyright|privacy|email)/i;
const VOLUME_PREFIX = /^(anf0[1-9]|npnf[12]\d\d)$/i;
const USER_AGENT = "RiseUpBibleChurchLibrary/1.0 (+https://rubcosizweni.com)";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "authorization, apikey, content-type",
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS,
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=86400",
    },
  });
}

function attr(attrs, name) {
  const match = String(attrs).match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, "i"));
  return match ? match[1] : "";
}

function decode(text) {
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

async function fetchPage(path) {
  try {
    const response = await fetch(`https://${ALLOWED_HOST}${path}`, {
      headers: { accept: "text/html", "user-agent": USER_AGENT },
      redirect: "follow",
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok) return "";
    return await response.text();
  } catch {
    return "";
  }
}

/** Every section link on a page, in document order, deduplicated by slug. */
function linksFrom(html) {
  const sections = [];
  const seen = new Set();
  const anchor = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let match = anchor.exec(html);
  while (match && sections.length < MAX_SECTIONS) {
    const href = String(attr(match[1], "href")).split("?")[0].split("#")[0];
    if (/\.html$/i.test(href)) {
      const slug = href.split("/").pop().replace(/\.html$/i, "");
      if (slug && !SKIP_NAME.test(slug) && !seen.has(slug)) {
        seen.add(slug);
        sections.push({
          slug,
          title: decode(attr(match[1], "title")) || decode(match[2]) || slug,
        });
      }
    }
    match = anchor.exec(html);
  }
  return sections;
}

/**
 * The section a work opens at: its own first section, the volume section it was
 * printed as, or — for a work with no readable text of its own — the edition its
 * landing page points into.
 */
function findStart(html, author, work) {
  const pattern = /\/ccel\/([A-Za-z0-9._-]+)\/([A-Za-z0-9._-]+)\/([A-Za-z0-9._-]+)\.html/gi;
  let own = null;
  let ownVolume = null;
  let fallback = null;
  let match = pattern.exec(html);
  while (match) {
    const [, linkAuthor, linkWork, slug] = match;
    if (!SKIP_NAME.test(slug)) {
      if (linkAuthor === author && linkWork === work) {
        if (!own) own = { author, work, slug };
        const volume = slug.split(".")[0];
        if (!ownVolume && volume !== work && VOLUME_PREFIX.test(volume)) {
          ownVolume = { author, work, slug };
        }
      } else if (!fallback) {
        fallback = { author: linkAuthor, work: linkWork, slug };
      }
    }
    match = pattern.exec(html);
  }
  return { start: ownVolume || own || fallback, fallback };
}

function sameTree(slug, root) {
  return slug === root || slug.startsWith(`${root}.`);
}

/** The reading pane of a section page, and how much text it holds. */
function contentLength(html) {
  const source = String(html || "");
  const start = source.search(/<div[^>]*class="[^"]*\bbook-content\b[^"]*"/i);
  if (start < 0) return 0;
  const after = source.slice(start);
  const end = after.search(/<table[^>]*class="[^"]*book_navbar/i);
  const pane = end > 0 ? after.slice(0, end) : after;
  return pane.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length;
}

function clean(sections) {
  return sections.map((section, index) => ({
    slug: section.slug,
    title: section.title || section.slug,
    order: index + 1,
  }));
}

/** The work's subtree of the contents of the volume it was printed in. */
async function volumeTree(start) {
  const volume = start.slug.split(".")[0];
  if (!volume) return null;
  const volumeAuthor = VOLUME_PREFIX.test(volume) ? "schaff" : start.author;
  const toc = linksFrom(await fetchPage(`/ccel/${volumeAuthor}/${volume}.toc.html`));
  let tree = toc.filter((section) => sameTree(section.slug, start.slug));
  if (!tree.length) return null;
  // The first entry is the work's own heading; it holds no text, so open on its
  // first part instead.
  if (tree.length > 1 && tree[0].slug === start.slug) tree = tree.slice(1);
  return { sections: tree, edition: { author: volumeAuthor, work: volume } };
}

/** Another edition of the same text, from a work-level link on the landing page. */
function findAlternate(html, author, work) {
  const pattern = /\/ccel\/([A-Za-z0-9._-]+)\/([A-Za-z0-9._-]+)\.html/gi;
  let match = pattern.exec(html);
  while (match) {
    const [, linkAuthor, linkWork] = match;
    if ((linkAuthor !== author || linkWork !== work) && !SKIP_NAME.test(linkWork)) {
      return { author: linkAuthor, work: linkWork };
    }
    match = pattern.exec(html);
  }
  return null;
}

/**
 * The sections of one work: its own contents page first, then the volume it was
 * printed in, then its landing page.
 */
async function resolveWork(author, work, depth = 0) {
  // A work whose slug is itself a section of a larger volume (`anf01.vi`).
  if (work.includes(".") && VOLUME_PREFIX.test(work.split(".")[0])) {
    const tree = await volumeTree({ author, work, slug: work });
    if (tree && tree.sections.length) {
      return {
        sections: clean(tree.sections),
        author: tree.edition.author,
        work: tree.edition.work,
        single: tree.sections.length === 1,
      };
    }
  }

  const [tocPage, landing] = await Promise.all([
    fetchPage(`/ccel/${author}/${work}.toc.html`),
    fetchPage(`/ccel/${author}/${work}`),
  ]);

  const { start, fallback } = findStart(landing, author, work);
  const contents = linksFrom(tocPage);
  const landingLinks = linksFrom(landing);

  let edition = { author, work };
  let sections = contents.filter((section) => sameTree(section.slug, work));

  // A landing page always links its opening section; only two or more links mean
  // the page itself carries the work's contents.
  const landingOwn = landingLinks.filter((section) => sameTree(section.slug, work));
  if (!sections.length && landingOwn.length > 1) sections = landingOwn;

  if (!sections.length && start) {
    const viaVolume = await volumeTree(start);
    if (viaVolume) {
      sections = viaVolume.sections;
      edition = viaVolume.edition;
    } else {
      const tree = [...contents, ...landingLinks].filter((section) =>
        sameTree(section.slug, start.slug),
      );
      sections = tree.length ? tree : [{ slug: start.slug, title: "" }];
      edition = { author: start.author, work: start.work };
    }
  }

  if (!sections.length) sections = contents.length ? contents : landingLinks;

  if (!sections.length) return { sections: [], author, work, unavailable: true };

  // A work CCEL holds only as metadata: its opening page is a stub. Follow the
  // edition the landing page points at instead, when there is one.
  if (sections.length === 1) {
    const firstPage = await fetchPage(
      `/ccel/${edition.author}/${edition.work}/${sections[0].slug}.html`,
    );
    const readable =
      !!firstPage &&
      !NO_READER.test(firstPage) &&
      !ERROR_PAGE.test(firstPage) &&
      contentLength(firstPage) > 200;
    if (!readable) {
      const viaVolume =
        fallback && fallback.slug !== sections[0].slug ? await volumeTree(fallback) : null;
      if (viaVolume) {
        sections = viaVolume.sections;
        edition = viaVolume.edition;
      } else {
        const alternate = depth < 1 ? findAlternate(landing, author, work) : null;
        if (alternate) {
          const resolved = await resolveWork(alternate.author, alternate.work, depth + 1);
          if (resolved.sections.length) return resolved;
        }
        return { sections: [], author, work, unavailable: true };
      }
    }
  }

  if (sections.length === 1 && !sections[0].title) {
    const title = landing.match(/<title>([\s\S]*?)<\/title>/i);
    sections[0].title = decode(title ? title[1].split(" - ")[0] : "") || "Full text";
  }

  return {
    sections: clean(sections),
    author: edition.author,
    work: edition.work,
    single: sections.length === 1,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "GET") return json({ error: "Method not allowed." }, 405);

  const url = new URL(req.url);
  const author = url.searchParams.get("author") || "";
  const work = url.searchParams.get("work") || "";

  if (!SLUG.test(author) || !SLUG.test(work)) {
    return json({ error: "A valid author and work are required." }, 400);
  }

  return json(await resolveWork(author, work));
});
