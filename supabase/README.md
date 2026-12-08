# Supabase

Authentication, application data and file storage use the app's Supabase project.
The static browser app uses Supabase Auth sessions and the caller-scoped Supabase
client. Database row-level security (RLS) must enforce member ownership and
administrative permissions for every operation.

Configure these environment variables in the local environment and the current
app host:

- `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (or
  `VITE_SUPABASE_PUBLISHABLE_KEY`) for browser auth/data access.
- `VITE_SUPABASE_AUTH_REDIRECT_URL` for native builds that use a custom/deep-link
  callback. This is a public redirect URI, not a credential.
- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` only when running the trusted
  repository import scripts. Never expose these to the browser.

Supabase Auth handles password sign-in, Google OAuth, password recovery, TOTP
authenticator factors and optional phone factors. For web, add the app's
`/#/mfa` and `/#/reset-password` callback URLs to Supabase Auth's allowed
redirect URLs. For a native build, set `VITE_SUPABASE_AUTH_REDIRECT_URL` to the
registered deep-link callback base URL and add the resulting callback URLs to
the allow list. Configure Google in the Supabase Auth provider settings, and
configure an SMS provider before enabling phone MFA.
Remembered-device bypass is not supported by this Supabase MFA flow.

- `migrations/20261205120000_ccel_library.sql` creates `ccel_library_books` and
  `book_reading_progress`, enables RLS, migrates the church's existing uploads and
  seeds the first curated CCEL classics.
- `migrations/20261205140000_ccel_book_sections.sql` adds `ccel_book_sections`
  (one row per chapter, readable by signed-in members). The reader serves every
  chapter from this table, so it never calls CCEL.
- `migrations/20261205160000_hero_slides.sql` creates `hero_slides`, the four
  slides (verse of the day, events, theme of the year, theme of the month) the
  church office edits at **Admin → Home hero** for the member home hero.
- `migrations/20261206000000_event_feature_images.sql` adds `image_url` to
  `events`, the feature image the church office uploads on **Admin → Events**;
  it is shown beside the event on the members' Events page.
- `migrations/20261206100000_church_notifications.sql` creates `notifications`,
  the church updates the office sends from **Admin → Notifications**. Members
  read them in the notification bell beside their profile icon, together with
  the event reminders saved in `event_reminders`.
- `migrations/20261205150000_open_book_sources.sql` records where a work's
  chapters came from (`content_source`) and when they were imported
  (`content_imported_at`), and backfills works that already had stored sections.
- `scripts/sync-ccel-sections.mjs` imports clean chapters into
  `ccel_book_sections` from open, public-domain Christian sources:
  - **Project Gutenberg** first — a curated edition for the featured classics,
    then a scored title/author search for other works.
  - **Internet Archive** as a fallback when Gutenberg has no confident match.
  - **CCEL's own static ThML file** (`https://ccel.org/ccel/<author>/<work>.xml`)
    last, for a work no open edition covers. Its top-level divisions become the
    chapters — a reference work such as a dictionary gets one section per letter
    group. This is the static archive file, not the CCEL reader endpoint that
    answers automated requests with HTTP 403.

  Each work's text is cleaned (licence wrapper removed), split at chapter/book
  headings (or into readable parts for continuous prose), sanitized, and stored
  one row per chapter. The work's `sections` list, `content_source` and
  `content_imported_at` are updated too, so the reader's table of contents comes
  straight from Supabase. Works with no confident source are reported and left
  unimported rather than guessed.

  ```bash
  SUPABASE_URL=https://<project-ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<service-role-key> \
    node supabase/scripts/sync-ccel-sections.mjs
  ```

  By default it imports the featured and popular classics. Options:
  `--all` (every available catalogue work), `--book=<author_slug>/<work_slug>`
  (repeatable), `--limit=<n>`, `--batch-size=<n>` (works per batch, default 10),
  `--force` (re-import works already stored), `--dry-run` (resolve sources
  without writing), `--static-only` (read CCEL's static ThML file directly — one
  request per work, for a whole-catalogue sweep), `--skip=<author>/<work>,...`
  (works a resumed sweep should not retry), `--delay-ms=<n>` (pause between
  works, default 800 ms),
  `--request-delay-ms=<n>` (pause between upstream requests, default 300 ms),
  `--retries=<n>` (retries for transient failures, default 3), and
  `--report=<path>` (also write the run report as JSON).

  A whole-catalogue sweep reads CCEL's static file once per work:

  ```bash
  node supabase/scripts/sync-ccel-sections.mjs --all --static-only \
    --delay-ms=0 --request-delay-ms=0 --report=/tmp/sweep.json
  ```

  Re-run it with `--skip=` holding the failed works from the previous report to
  resume. Of the 1,300 catalogue works, 1,031 carry text. The other 269 have no
  digital edition on CCEL — `ccel.org/ccel/<author>/<work>.xml` is a "Work info"
  page rather than a text — and no Gutenberg/Archive edition either, so the
  reader labels them "Text not imported".

  Each work is committed on its own and works already imported are skipped, so a
  long `--all` sweep can be stopped and re-run to resume where it left off.
  Requests are spaced out and transient failures (network errors, timeouts, 429,
  5xx) are retried with exponential backoff. Only chapters with real text are
  saved; if a work fails partway it is cleared again, so the reader never shows
  blank sections. The run ends with a per-book report: successes with their
  chapter counts, and failures with the source URL, HTTP status and reason
  (including "parsed text is empty").
- `scripts/import-local-books.mjs` is the offline-first importer. It reads
  Markdown/text book files from `supabase/library` (format:
  [library/README.md](./library/README.md)), skips any file whose `license` or
  `source` the app may not republish, splits the body at Markdown headings (or
  CHAPTER/BOOK/PART headings in plain text), and upserts only non-empty sections
  into `ccel_book_sections` in small batches. No book source is contacted, so
  there are no HTTP 403s or timeouts.

  ```bash
  SUPABASE_URL=https://<project-ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<service-role-key> \
    node supabase/scripts/import-local-books.mjs --dir=supabase/library
  ```

  Options: `--dir=<path>` (default `supabase/library`),
  `--book=<author_slug>/<work_slug>` (repeatable), `--batch-size=<n>`
  (default 10), `--dry-run` and `--report=<path>` (JSON). The run ends with a
  per-file report of imported section counts, skipped files with the
  license/source reason, and failures. Re-running a file replaces its sections,
  so the import is idempotent.
- `scripts/sync-ccel-catalogue.mjs` fills `ccel_library_books` with the whole CCEL
  catalogue (about 1,300 works) read from CCEL's author index. It is additive and
  safe to re-run; church uploads and hand-written descriptions are never touched.
  Categories are the era of each work, taken from the author's dates.
- `functions/fetch-ccel-section/index.js` and `functions/ccel-work/index.js` are
  the previous live-CCEL path. The app no longer calls them: the reader reads
  `ccel_book_sections` and the catalogue's stored section list directly, so it
  never hits CCEL's HTTP 403 challenge. The functions remain in the repository
  for reference and are not required for the library to work.

## The reader

`src/routes/_authed/library.read.$bookId.jsx` loads a work's chapters from
`ccel_book_sections` (via `fetchImportedWork` / `fetchImportedSection` in
`src/lib/ccel.js`). The reader reads strictly from Supabase and never fetches a
chapter live: when a work has no imported chapters the page shows "Chapters
haven't been imported yet", and when a single section is missing from the
database it shows a clean "This chapter hasn't been imported into the church
library yet" panel instead. The library card marks such books as
"Text not imported". Run an import script to populate it.

## The Study Bible

The Study Bible reads the King James text and its commentary straight from the
Free Use Bible API (`https://bible.helloao.org`), which is public and CORS-open:
no Supabase table, function or key is involved.
