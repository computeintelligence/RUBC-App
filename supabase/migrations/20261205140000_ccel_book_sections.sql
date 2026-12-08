-- Rise-Up Bible Church — stored CCEL section text.
--
-- CCEL now answers the Edge Function with HTTP 403 (its "Establishing a secure
-- connection" challenge), so the reader cannot depend on fetching every chapter
-- on demand. A curated work's sections are pre-populated here by
-- supabase/scripts/sync-ccel-sections.mjs, and fetch-ccel-section serves them
-- from this table first, writing back anything it does manage to fetch live.

create table if not exists public.ccel_book_sections (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.ccel_library_books(id) on delete cascade,
  section_slug text not null,
  section_index integer not null default 0,
  title text,
  html_content text not null,
  updated_at timestamptz not null default now(),
  unique (book_id, section_slug)
);

create index if not exists ccel_book_sections_book_idx
  on public.ccel_book_sections (book_id, section_index);

alter table public.ccel_book_sections enable row level security;

-- Signed-in members read stored chapters. Writes come from the Edge Function and
-- the sync script, both on the service role, which bypasses RLS.
drop policy if exists ccel_book_sections_read on public.ccel_book_sections;
create policy ccel_book_sections_read on public.ccel_book_sections
  for select to authenticated using (true);
