-- Feedback-Mail pro Konto statt pro Event: Sie kommt jetzt einmal am Tag nach
-- der Registrierung. Versand und abgeschicktes Feedback werden am Konto
-- vermerkt (auth.users.raw_app_meta_data: feedback_request_sent_at,
-- feedback_submitted_at - kein Schema nötig). Die beiden Spalten am Event
-- (2026-11-19-add-reviews.sql) werden nicht mehr gebraucht.
--
-- REIHENFOLGE: Diese Migration darf erst laufen, NACHDEM der neue Code
-- deployt ist. Der alte Code liest beide Spalten in jedem select()/returning()
-- auf events; ohne sie liefern Event-Seiten, Event-Bearbeitung und der
-- tägliche Cron 500.
alter table public.events
  drop column if exists feedback_request_sent_at,
  drop column if exists feedback_submitted_at;
