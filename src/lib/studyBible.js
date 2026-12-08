/**
 * The Study Bible's commentary, from the same Free Use Bible API the Bible page
 * reads (https://bible.helloao.org): open JSON on a global CDN with CORS, so the
 * browser fetches it directly — no key, no proxy.
 *
 * `/api/c/{commentary}/{book}/{chapter}.json` returns one chapter's notes keyed by
 * verse, which the Study Bible shows beside the King James text.
 */

import { TRANSLATION } from "./bible";

const BASE = "https://bible.helloao.org/api";

/** Commentaries shown first, in this order; the rest follow alphabetically. */
const PREFERRED = [
  "tyndale",
  "matthew-henry",
  "adam-clarke",
  "jamieson-fausset-brown",
  "john-gill",
  "barnes",
  "calvincommentaries",
  "luther",
  "scofield",
  "tsk",
];

export const DEFAULT_COMMENTARY = "tyndale";

let commentariesPromise = null;

/** The English commentaries the API offers, best known first. */
export function fetchCommentaries() {
  if (!commentariesPromise) {
    commentariesPromise = fetch(`${BASE}/available_commentaries.json`)
      .then((res) => {
        if (!res.ok) throw new Error("Could not load the commentaries.");
        return res.json();
      })
      .then((data) =>
        (data.commentaries || [])
          .filter((commentary) => commentary.language === "eng")
          .map((commentary) => ({
            id: commentary.id,
            name: commentary.englishName || commentary.name,
            books: commentary.numberOfBooks || 0,
          }))
          .sort((a, b) => {
            const aRank = PREFERRED.indexOf(a.id);
            const bRank = PREFERRED.indexOf(b.id);
            if (aRank >= 0 || bRank >= 0) {
              return (aRank < 0 ? 99 : aRank) - (bRank < 0 ? 99 : bRank);
            }
            return a.name.localeCompare(b.name, "en");
          }),
      )
      .catch((error) => {
        commentariesPromise = null;
        throw error;
      });
  }
  return commentariesPromise;
}

function noteText(content) {
  return (content || [])
    .map((part) => (typeof part === "string" ? part : part?.text || ""))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

const noteCache = new Map();

/** One chapter's notes: `{ [verseNumber]: text }`. */
export function fetchCommentaryNotes(commentaryId, book, chapter) {
  const key = `${commentaryId}/${book}/${chapter}`;
  if (!noteCache.has(key)) {
    noteCache.set(
      key,
      fetch(`${BASE}/c/${commentaryId}/${book}/${chapter}.json`)
        .then((res) => {
          if (res.status === 404) return { notes: {}, missing: true };
          if (!res.ok) throw new Error("Could not load that commentary chapter.");
          return res.json();
        })
        .then((data) => {
          const notes = {};
          for (const item of data.chapter?.content || []) {
            if (item?.type !== "verse") continue;
            const text = noteText(item.content);
            if (text) notes[item.number] = text;
          }
          return { notes, missing: false };
        })
        .catch((error) => {
          noteCache.delete(key);
          throw error;
        }),
    );
  }
  return noteCache.get(key);
}

export const SCRIPTURE_LABEL = `${TRANSLATION} · King James Version`;
