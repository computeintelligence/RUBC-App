// The full Bible from the Free Use Bible API (https://bible.helloao.org): static JSON on a
// global CDN with open CORS, so the browser reads it directly — no key, no proxy, no limits.
// Every version the reader can switch to is public domain.
const BASE = "https://bible.helloao.org/api";

export const TRANSLATION = "eng_kjv";

// The versions offered by the reader's version switch.
export const TRANSLATIONS = [
  { id: "eng_kjv", short: "KJV", name: "King James Version" },
  { id: "eng_asv", short: "ASV", name: "American Standard Version" },
  { id: "eng_web", short: "WEB", name: "World English Bible" },
  { id: "BSB", short: "BSB", name: "Berean Standard Bible" },
  { id: "eng_ylt", short: "YLT", name: "Young’s Literal Translation" },
];

export const TRANSLATION_NAME = "King James Version";

export function translationName(id) {
  return TRANSLATIONS.find((item) => item.id === id)?.name || TRANSLATION_NAME;
}

export const DEFAULT_PASSAGE = { book: "PSA", chapter: 119 };

// The books and their chapter counts, fetched once per version per visit.
const booksCache = new Map();
export function fetchBooks(translation = TRANSLATION) {
  if (!booksCache.has(translation)) {
    booksCache.set(
      translation,
      fetch(`${BASE}/${translation}/books.json`)
        .then((res) => {
          if (!res.ok) throw new Error("Could not load the book list.");
          return res.json();
        })
        .then((data) =>
          (data.books || []).map((book) => ({
            id: book.id,
            name: book.commonName || book.name,
            chapters: book.numberOfChapters,
          })),
        )
        .catch((error) => {
          booksCache.delete(translation);
          throw error;
        }),
    );
  }
  return booksCache.get(translation);
}

// One chapter's verses, kept in memory so going back and forth is instant.
const chapterCache = new Map();
export function fetchChapter(book, chapter, translation = TRANSLATION) {
  const key = `${translation}/${book}/${chapter}`;
  if (!chapterCache.has(key)) {
    chapterCache.set(
      key,
      fetch(`${BASE}/${translation}/${book}/${chapter}.simple.json`)
        .then((res) => {
          if (!res.ok) throw new Error("Could not load that chapter.");
          return res.json();
        })
        .then((data) =>
          (data.chapter?.content || [])
            .filter((part) => part.type === "verse")
            .map((part) => ({ n: part.number, text: part.text })),
        )
        .catch((error) => {
          chapterCache.delete(key);
          throw error;
        }),
    );
  }
  return chapterCache.get(key);
}

export function bookName(books, id) {
  return books.find((book) => book.id === id)?.name || id;
}
