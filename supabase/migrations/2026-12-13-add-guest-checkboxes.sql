-- "Checkboxen für Gäste": up to 5 named checkboxes per event
-- ([{ "id": uuid, "label": text }], see src/lib/guest-checkboxes.ts) and the
-- ids each guest ticked. Additive - old code ignores both columns.
-- REIHENFOLGE: Muss VOR dem Deploy des neuen Codes laufen (nichts Bestehendes
-- wird verändert); der neue Code liest beide Spalten bei jeder Event- und
-- Gästeabfrage und schlägt ohne sie fehl - lokal genauso, weil die App gegen
-- die Produktions-DB läuft.
alter table public.events
  add column guest_checkboxes jsonb not null default '[]'::jsonb
  check (jsonb_typeof(guest_checkboxes) = 'array' and jsonb_array_length(guest_checkboxes) <= 5);
alter table public.guests
  add column checked_boxes text[] not null default '{}';
