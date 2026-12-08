import { sanitizeCcelHtml } from "../../src/lib/ccelHtml.js";

const SECTION_DIVS = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\/?div([1-6])\b[^>]*>/gi;

function attribute(source, name) {
  const match = String(source).match(new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, "i"));
  return match?.[2] || "";
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function parseSectionTree(xml) {
  const roots = [];
  const stack = [];
  let match = SECTION_DIVS.exec(xml);

  while (match) {
    const token = match[0];
    if (!token.startsWith("<!--") && !token.startsWith("<![CDATA[")) {
      const level = Number(match[1]);
      const tagName = `div${level}`;
      if (token.startsWith("</")) {
        let index = stack.length - 1;
        while (index >= 0 && stack[index].tagName !== tagName) index -= 1;
        if (index >= 0) {
          for (let cursor = stack.length - 1; cursor >= index; cursor -= 1) {
            stack[cursor].closeStart = match.index;
            stack[cursor].end = SECTION_DIVS.lastIndex;
          }
          stack.splice(index);
        }
      } else {
        const node = {
          tagName,
          id: attribute(token, "id"),
          title: attribute(token, "title"),
          start: match.index,
          openEnd: SECTION_DIVS.lastIndex,
          closeStart: SECTION_DIVS.lastIndex,
          end: SECTION_DIVS.lastIndex,
          children: [],
          path: [],
        };
        const parent = stack.at(-1);
        node.path = [...(parent?.path || []), ...(node.id ? [node.id] : [])];
        if (parent) parent.children.push(node);
        else roots.push(node);

        if (!/\/\s*>$/.test(token)) {
          stack.push(node);
        }
      }
    }
    match = SECTION_DIVS.exec(xml);
  }

  for (const node of stack) {
    node.closeStart = xml.length;
    node.end = xml.length;
  }
  SECTION_DIVS.lastIndex = 0;
  return roots;
}

function pathMatches(node, workSlug, sectionSlug) {
  const wanted = sectionSlug.split(".");
  if (wanted[0] === workSlug) wanted.shift();
  const path = node.path.flatMap((id) => id.split("."));
  if (!wanted.length) return path.at(-1) === workSlug;
  if (path.length < wanted.length) return false;
  return wanted.every((part, index) => path[path.length - wanted.length + index] === part);
}

function ownContent(xml, node) {
  const children = node.children
    .filter((child) => child.end > child.start)
    .sort((left, right) => left.start - right.start);
  const fragments = [];
  let cursor = node.openEnd;
  for (const child of children) {
    if (child.start >= cursor) fragments.push(xml.slice(cursor, child.start));
    cursor = Math.max(cursor, child.end);
  }
  fragments.push(xml.slice(cursor, node.closeStart));
  return fragments.join(" ");
}

function thmlToHtml(fragment, title) {
  let html = String(fragment || "")
    .replace(/<\?xml[\s\S]*?\?>/gi, " ")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(pb|scripCom)\b[^>]*\/?>/gi, " ")
    .replace(/<head\b[^>]*>/gi, "<h3>")
    .replace(/<\/head>/gi, "</h3>")
    .replace(/<q\b[^>]*>/gi, "<blockquote>")
    .replace(/<\/q>/gi, "</blockquote>")
    .replace(/<(scripture|note|scripRef|foreign|gloss|term)\b[^>]*>/gi, "<span>")
    .replace(/<\/(scripture|note|scripRef|foreign|gloss|term)>/gi, "</span>")
    .replace(/<td\b[^>]*>/gi, " ")
    .replace(/<\/td>/gi, " ")
    .replace(/<tr\b[^>]*>/gi, "<p>")
    .replace(/<\/tr>/gi, "</p>");

  if (title && !/<h[1-6]\b/i.test(html)) {
    html = `<h3>${escapeHtml(title)}</h3>${html}`;
  }
  return sanitizeCcelHtml(html);
}

/** Match static ThML division IDs to the catalogue's dotted section slugs. */
export function parseThmlSections(xml, workSlug, sections) {
  const source = String(xml || "");
  const nodes = [];
  const visit = (node) => {
    if (node.id) nodes.push(node);
    node.children.forEach(visit);
  };
  parseSectionTree(source).forEach(visit);

  const output = new Map();
  for (const section of sections || []) {
    if (!section?.slug) continue;
    const node = nodes.find((candidate) => pathMatches(candidate, workSlug, section.slug));
    if (!node) continue;
    const html = thmlToHtml(ownContent(source, node), node.title || section.title || "");
    if (html) output.set(section.slug, html);
  }
  return output;
}

function sectionTextLength(html) {
  return String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim().length;
}

const MIN_SECTION_CHARS = 200;

// A division that only holds a title page, preface or index reads as an empty
// chapter, so it never becomes a section.
const FRONT_MATTER =
  /^(title|title page|copyright|contents|table of contents|preface|foreword|introduction|dedication|acknowledg|abbreviations|bibliograph|index|errata|list of|note on the text)/i;

/**
 * A work's ThML divisions as reader sections. CCEL's own master file is the last
 * source for a work that no open edition covers: its divisions are the work's
 * books and chapters — for a reference work, its letter groups.
 *
 * Divisions nest (a part holds chapters, a letter holds entries), so every level
 * is visited and only divisions with text of their own become sections; a part
 * that merely holds chapters adds no empty section of its own.
 */
export function thmlSections(xml, workSlug) {
  const source = String(xml || "");
  const nodes = [];
  const visit = (node) => {
    nodes.push(node);
    node.children.forEach(visit);
  };
  parseSectionTree(source).forEach(visit);

  const rows = [];
  for (const node of nodes) {
    const title = String(node.title || "").trim();
    if (!title || FRONT_MATTER.test(title)) continue;
    const html = thmlToHtml(ownContent(source, node), title);
    if (sectionTextLength(html) < MIN_SECTION_CHARS) continue;
    rows.push({
      section_slug: `${workSlug}.${rows.length + 1}`,
      section_index: rows.length + 1,
      title,
      html_content: html,
    });
  }
  return rows;
}

function normalizeHeading(line) {
  return String(line || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.:]+$/, "")
    .toLowerCase();
}

/** Split plain text when its standalone chapter headings match catalogue titles. */
export function parsePlainTextSections(text, sections) {
  const lines = String(text || "").replace(/\r\n?/g, "\n").split("\n");
  const markers = [];
  let cursor = lines.length;

  for (const section of [...(sections || [])].reverse()) {
    const heading = normalizeHeading(section?.title);
    if (!section?.slug || !heading) continue;
    for (let index = cursor - 1; index >= 0; index -= 1) {
      if (normalizeHeading(lines[index]) === heading) {
        markers.push({ section, index });
        cursor = index;
        break;
      }
    }
  }

  markers.reverse();
  const output = new Map();
  for (let index = 0; index < markers.length; index += 1) {
    const { section, index: start } = markers[index];
    const end = markers[index + 1]?.index ?? lines.length;
    const body = lines
      .slice(start + 1, end)
      .join("\n")
      .trim();
    const paragraphs = body
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean)
      .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`)
      .join("");
    const html = sanitizeCcelHtml(`<h3>${escapeHtml(section.title)}</h3>${paragraphs}`);
    if (html) output.set(section.slug, html);
  }
  return output;
}
