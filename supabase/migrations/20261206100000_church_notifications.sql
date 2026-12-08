-- Church updates the office sends from the admin portal. Every signed-in
-- member reads them in the notification bell beside their profile icon.

create extension if not exists pgcrypto;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  kind text not null default 'church_update',
  active boolean not null default true,
  created_by_id uuid default auth.uid(),
  created_date timestamptz not null default now()
);

create index if not exists notifications_created_date_idx
  on public.notifications (created_date desc);

alter table public.notifications enable row level security;

drop policy if exists notifications_read on public.notifications;
create policy notifications_read on public.notifications
  for select to authenticated using (active);

drop policy if exists notifications_admin_write on public.notifications;
create policy notifications_admin_write on public.notifications
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
