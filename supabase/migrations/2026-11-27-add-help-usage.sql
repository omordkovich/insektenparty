-- Hilfe-Chat (docs/superpowers/specs/2026-11-27-hilfe-chat-design.md).
-- Additiv - der alte Code ignoriert die Tabelle.
-- REIHENFOLGE: Diese Migration MUSS laufen, BEVOR der neue Code deployt wird.
-- Ohne die Tabelle beantwortet /api/help/ask keine Frage (der Chat zeigt dann
-- den Mail-Weg) und der tägliche Cron loggt einen Fehler.
--
-- help_usage: wie viele KI-Fragen ein angemeldeter Nutzer an einem Tag
-- (Europe/Berlin) gestellt hat. Bewusst KEIN Fragetext - gezählt wird nur.
-- Der tägliche Cron löscht alle Tage vor heute.
create table public.help_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  count integer not null default 0 check (count >= 0),
  primary key (user_id, day)
);

-- Like guests: RLS on without policies - only the server's database
-- connection reads and writes this table.
alter table public.help_usage enable row level security;
