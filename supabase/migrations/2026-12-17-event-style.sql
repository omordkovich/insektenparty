-- "Schriften & Farben" für bezahlte Events: Schriftarten, Schriftgrößen,
-- Haupt- und Textfarbe (siehe src/lib/event-style.ts). {} = Standard des
-- Designs. Wird nur angewendet, solange plan = 'paid'; geprüft wird der
-- Inhalt in der App (validateEventStyle), hier nur der JSON-Typ.
-- REIHENFOLGE: Muss VOR dem Deploy des neuen Codes laufen (die App liest
-- und schreibt die Spalte).
alter table public.events
  add column style jsonb not null default '{}'::jsonb,
  add constraint events_style_is_object check (jsonb_typeof(style) = 'object');
