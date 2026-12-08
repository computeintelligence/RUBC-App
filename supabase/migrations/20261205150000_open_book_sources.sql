-- Rise-Up Bible Church — record where each classic's chapters came from.
--
-- Chapters are imported from open public-domain Christian sources (Project
-- Gutenberg, Internet Archive) instead of live CCEL fetches, because CCEL
-- answers automated requests for uncached chapters with an HTTP 403 challenge.
-- These columns let the reader and the library show which works have their text
-- imported yet, and which source it came from.

alter table public.ccel_library_books
  add column if not exists content_source text,
  add column if not exists content_imported_at timestamptz;

-- Works that already have stored sections were imported by the earlier pipeline.
update public.ccel_library_books b
set content_imported_at = coalesce(b.content_imported_at, now()),
    content_source = coalesce(b.content_source, 'ccel')
where b.content_imported_at is null
  and exists (select 1 from public.ccel_book_sections s where s.book_id = b.id);

create index if not exists ccel_library_books_imported_idx
  on public.ccel_library_books (content_imported_at) where source = 'ccel';
