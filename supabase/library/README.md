# Local book files

Drop Christian classic books here as Markdown (`.md`) or plain text (`.txt`)
files, then import them into Supabase:

```bash
SUPABASE_URL=https://<project-ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<service-role-key> \
  node supabase/scripts/import-local-books.mjs --dir=supabase/library
```

Nothing is fetched from the internet: the script reads these files, cleans
them, splits them at their headings and stores the sections in
`ccel_book_sections`.

## File format

Each file starts with a front-matter block:

```markdown
---
title: The Imitation of Christ
author: Thomas a Kempis
author_slug: kempis
work_slug: imitation
license: Public domain
source: Christian Open Library
---

## Book One

Chapter text…
```

- `author_slug` and `work_slug` must match a row in `ccel_library_books`. They
  can be left out when the file sits at `<author_slug>/<work_slug>.md`.
- `license` is required. Allowed: public domain, CC0, CC BY and CC BY-SA.
  Anything else (for example CC BY-NC, CC BY-ND or "all rights reserved") is
  skipped and listed in the report.
- `source` is optional, but when present it must be Christian Open Library,
  Project Gutenberg, Internet Archive or another public-domain source.

## Sections

- Markdown books split at their chapter-level headings (`##` in the example
  above); a single `# Book title` at the top does not become a section.
- Plain-text books split at `CHAPTER`, `BOOK`, `PART`, `SECTION` and similar
  headings.
- A file with no headings becomes one section.
- Headings with no text under them are dropped, so the reader never shows blank
  chapters.
