/**
 * CCEL returns each section as an HTML fragment. The app renders it, so it is
 * reduced to a small set of safe tags first: headings, paragraphs, quotations,
 * lists and links. Scripts, styles, navigation tables and every attribute
 * except a plain http(s) link are removed.
 */

const ALLOWED = new Set([
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
  "em",
  "strong",
  "i",
  "b",
  "br",
  "hr",
  "ul",
  "ol",
  "li",
  "sup",
  "sub",
  "span",
  "a",
  "div",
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

export function sanitizeCcelHtml(html) {
  let clean = String(html || "");
  clean = clean.replace(/<!--[\s\S]*?-->/g, " ");
  clean = clean.replace(DROP_WITH_CONTENT, " ");
  clean = clean.replace(DROP_VOID, " ");
  clean = clean.replace(NAVBAR, " ");

  clean = clean.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (match, rawTag, attrs) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED.has(tag)) return " ";
    if (match.startsWith("</")) return `</${tag}>`;
    if (tag === "br" || tag === "hr") return `<${tag}>`;
    if (tag === "a") {
      const href = safeHref(attrs);
      return href
        ? `<a href="${href}" target="_blank" rel="noopener noreferrer">`
        : "<a>";
    }
    return `<${tag}>`;
  });

  clean = clean.replace(/<a>\s*<\/a>/gi, " ");
  clean = clean.replace(/[ \t\r\n]+/g, " ");
  clean = clean.replace(/>\s+</g, "> <").trim();
  return clean;
}

/** Plain text of a sanitized section, used for the section's PDF download. */
export function ccelHtmlToText(html) {
  if (typeof DOMParser === "undefined") {
    return String(html || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
  doc.querySelectorAll("script, style, head").forEach((node) => node.remove());
  doc
    .querySelectorAll("p, div, br, h1, h2, h3, h4, h5, h6, li, tr, blockquote")
    .forEach((node) => node.append("\n\n"));
  return (doc.body ? doc.body.textContent : "").replace(/\n{3,}/g, "\n\n").trim();
}
