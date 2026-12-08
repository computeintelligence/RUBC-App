import assert from "node:assert/strict";
import test from "node:test";
import {
  licenseDecision,
  parseBookFile,
  parseFrontMatter,
  splitBookSections,
  splitMarkdownSections,
} from "./localBookText.mjs";

const BODY = "This is a chapter of real text. ".repeat(20);

function book(license = "Public domain", source = "Christian Open Library") {
  return `---
title: The Imitation of Christ
author: Thomas a Kempis
author_slug: kempis
work_slug: imitation
license: ${license}
source: ${source}
---

# The Imitation of Christ

## Book One

${BODY}

## Book Two

${BODY}
`;
}

test("front matter is read and removed from the body", () => {
  const { meta, body } = parseFrontMatter(book());
  assert.equal(meta.author_slug, "kempis");
  assert.equal(meta.license, "Public domain");
  assert.match(body, /^# The Imitation of Christ/);
});

test("only republishable licenses and sources are allowed", () => {
  assert.equal(licenseDecision({ license: "Public domain" }).allowed, true);
  assert.equal(licenseDecision({ license: "CC0 1.0" }).allowed, true);
  assert.equal(licenseDecision({ license: "CC BY-SA 4.0" }).allowed, true);
  assert.equal(licenseDecision({ license: "CC BY-NC 4.0" }).allowed, false);
  assert.equal(licenseDecision({ license: "All rights reserved" }).allowed, false);
  assert.equal(licenseDecision({}).allowed, false);
  assert.equal(
    licenseDecision({ license: "Public domain", source: "Some Paywalled Site" }).allowed,
    false,
  );
});

test("Markdown splits on the chapter heading level, not the book title", () => {
  const { body } = parseFrontMatter(book());
  const sections = splitMarkdownSections(body);
  assert.deepEqual(
    sections.map((section) => section.title),
    ["Book One", "Book Two"],
  );
  assert.match(sections[0].html, /^<h3>Book One<\/h3><p>/);
});

test("heading-only sections are dropped instead of saved blank", () => {
  const body = `# Title

## Chapter One

${BODY}

## Chapter Two

`;
  const sections = splitMarkdownSections(body);
  assert.equal(sections.length, 1);
  assert.equal(sections[0].title, "Chapter One");
});

test("a file without headings becomes one readable section", () => {
  const sections = splitBookSections(BODY, { title: "Sermon", markdown: true });
  assert.equal(sections.length, 1);
  assert.match(sections[0].html, /Sermon/);
});

test("plain text chapters are detected by their headings", () => {
  const text = `CHAPTER I

Of the beginning

${BODY}

CHAPTER II

Of the middle

${BODY}`;
  const sections = splitBookSections(text, { title: "Sample", markdown: false });
  assert.equal(sections.length, 2);
  assert.match(sections[0].title, /CHAPTER I/);
});

test("parseBookFile derives slugs from the folder path and flags empty text", () => {
  const parsed = parseBookFile("kempis/imitation.md", book());
  assert.equal(parsed.authorSlug, "kempis");
  assert.equal(parsed.workSlug, "imitation");
  assert.equal(parsed.sections.length, 2);
  assert.equal(parsed.skipReason, "");

  const disallowed = parseBookFile("kempis/imitation.md", book("All rights reserved"));
  assert.equal(disallowed.sections.length, 0);
  assert.match(disallowed.skipReason, /license not allowed/);

  const empty = parseBookFile(
    "kempis/imitation.md",
    book().replaceAll(BODY, ""),
  );
  assert.match(empty.emptyReason, /parsed text is empty/);
});
