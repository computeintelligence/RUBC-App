-- Rise-Up Bible Church — flag works CCEL holds only as metadata.
--
-- A small share of the catalogue's CCEL works have no reader-compatible text
-- (the site shows "We're sorry, there does not appear to be a reader compatible
-- version of this book"). They stay in the table so a later re-sync keeps their
-- metadata, but the library does not offer them until they can be read.

alter table public.ccel_library_books
  add column if not exists is_available boolean not null default true;

create index if not exists ccel_library_books_available_idx
  on public.ccel_library_books (is_available) where source = 'ccel';
