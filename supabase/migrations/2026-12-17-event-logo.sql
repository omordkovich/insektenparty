-- Eigenes Logo für bezahlte Events (docs/superpowers/specs/2026-12-17-event-logo-upload-design.md).
-- events.logo_url: Cloudinary-URL des Logos (null = Logo des Designs). Wird
-- nur angewendet, solange plan = 'paid'. logo_rights_confirmed_at: wann der
-- Host bestätigt hat, die Rechte am Bild zu haben.
-- logo_reports: Meldungen zu Logos ("Bild melden"). Das gemeldete Bild bleibt
-- mit logo_url als Nachweis stehen; on delete cascade räumt mit dem Event auf.
-- REIHENFOLGE: Muss VOR dem Deploy des neuen Codes laufen (die App liest die
-- Spalten und schreibt in die Tabelle).
alter table public.events
  add column logo_url text,
  add column logo_rights_confirmed_at timestamptz;

create table public.logo_reports (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  logo_url text not null,
  reason text not null
    check (reason in ('illegal', 'copyright', 'personal_rights', 'other')),
  details text not null,
  reporter_name text not null,
  reporter_email text not null,
  locale text not null,
  status text not null default 'open'
    check (status in ('open', 'removed', 'rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

-- Pro Event und Melder nur eine offene Meldung.
create unique index logo_reports_open_unique
  on public.logo_reports (event_id, lower(reporter_email))
  where status = 'open';

-- Like purchases/guests/reviews: RLS on without policies - only the server's
-- database connection reads and writes this table.
alter table public.logo_reports enable row level security;
