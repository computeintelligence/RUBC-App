-- Feature images for calendar events: the church office uploads a picture per
-- event and it appears beside the event in the member app.
alter table public.events add column if not exists image_url text;
