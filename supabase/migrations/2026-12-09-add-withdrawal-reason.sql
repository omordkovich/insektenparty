-- Widerruf mit freiwilligem Grund (docs/superpowers/specs/2026-12-08-stripe-checkout-design.md,
-- Nachtrag "Hinweis und freiwilliger Grund beim Widerruf").
-- Additiv - der alte Code ignoriert die Spalte.
-- REIHENFOLGE: Muss VOR dem Deploy des neuen Codes laufen (der neue Code
-- schreibt die Spalte beim Widerruf).
--
-- purchases.withdrawal_reason: der Grund, den der Käufer beim Widerruf wählt
-- (null = keine Angabe). Nur Gründe, die eine Erstattungspflicht auslösen
-- können: Funktioniert nicht / Kauf ohne Zustimmung der Eltern.
alter table public.purchases
  add column withdrawal_reason text
    check (withdrawal_reason in ('not_working', 'no_parental_consent'));
