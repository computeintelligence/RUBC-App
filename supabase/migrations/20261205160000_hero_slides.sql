-- Rise-Up Bible Church — the home hero slides, editable from the admin portal.
-- One row per slide kind; the daily verse and the events list stay automatic
-- unless the office fills in an override.

create extension if not exists pgcrypto;

create table if not exists public.hero_slides (
  id uuid primary key default gen_random_uuid(),
  kind text not null unique check (kind in ('verse', 'events', 'theme_year', 'theme_month')),
  eyebrow text,
  title text,
  body text,
  reference text,
  image_url text,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.hero_slides enable row level security;

drop policy if exists hero_slides_read on public.hero_slides;
create policy hero_slides_read on public.hero_slides
  for select to authenticated using (true);

drop policy if exists hero_slides_admin_write on public.hero_slides;
create policy hero_slides_admin_write on public.hero_slides
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.hero_slides (kind, eyebrow, title, body, reference, active) values
  ('verse', 'Verse of the day', null, null, null, true),
  ('events', 'This week', 'Gather with us', 'Weekly gatherings and what is coming up next.', null, true),
  ('theme_year', 'Theme of the year', 'Rooted in Christ', 'As ye have therefore received Christ Jesus the Lord, so walk ye in him: rooted and built up in him, and stablished in the faith, as ye have been taught, abounding therein with thanksgiving.', 'Colossians 2:6-7', true),
  ('theme_month', 'Theme of the month', 'A Season of Thanksgiving', 'In every thing give thanks: for this is the will of God in Christ Jesus concerning you.', '1 Thessalonians 5:18', true)
on conflict (kind) do nothing;
