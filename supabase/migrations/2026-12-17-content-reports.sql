-- "Verstoß melden" für alle Inhalte (docs/superpowers/specs/2026-12-17-event-logo-upload-design.md,
-- Nachtrag 2026-12-17): Meldungen betreffen nicht mehr nur das Logo, sondern
-- auch Texte, Gästeliste oder Sonstiges. target sagt, worum es geht; logo_url
-- ist nur bei target = 'logo' gesetzt.
-- Hinweis: Die Tabelle heißt trotz Namen weiter logo_reports und enthält ALLE
-- Meldungen (kein Umbenennen).
-- REIHENFOLGE: Muss VOR dem Deploy des neuen Codes laufen (die App schreibt
-- target und liest den neuen Index).
alter table public.logo_reports
  add column target text not null default 'logo'
    check (target in ('logo', 'texts', 'guests', 'other'));

alter table public.logo_reports
  alter column logo_url drop not null;

alter table public.logo_reports
  add constraint logo_reports_logo_url_matches_target
    check ((target = 'logo') = (logo_url is not null));

-- Pro Event, Melder und Ziel nur eine offene Meldung.
drop index public.logo_reports_open_unique;
create unique index logo_reports_open_unique
  on public.logo_reports (event_id, lower(reporter_email), target)
  where status = 'open';
