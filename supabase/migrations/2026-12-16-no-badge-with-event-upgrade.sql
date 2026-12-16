-- "Ohne GASTZILLA-Hinweis" auch beim Freischalten eines bestehenden Events
-- (event_upgrade, z. B. „Ganzes Event freischalten“ im Design-Dialog) als
-- zweiter Posten derselben Zahlung.
-- REIHENFOLGE: Muss VOR dem Deploy des neuen Codes laufen (sonst schlägt ein
-- solcher Kauf beim Anlegen fehl; alles andere funktioniert weiter).
alter table public.purchases
  drop constraint purchases_with_no_badge_paid_event,
  add constraint purchases_with_no_badge_whole_event
    check (not with_no_badge or product in ('paid_event', 'event_upgrade'));
