-- Weiteres Event mit "Ohne GASTZILLA-Hinweis" in einem Kauf
-- (docs/superpowers/specs/2026-12-16-delete-notice-and-plan-choice-design.md).
-- Additiv - der alte Code ignoriert die Spalte.
-- REIHENFOLGE: Muss VOR dem Deploy des neuen Codes laufen (der neue Code
-- liest und schreibt die Spalte bei jedem Kauf).
--
-- purchases.with_no_badge: true = zum neuen Event wurde "Ohne GASTZILLA-Hinweis"
-- mitgekauft (zwei Posten in einer Stripe-Zahlung). Nur bei product = 'paid_event'.
alter table public.purchases
  add column with_no_badge boolean not null default false,
  add constraint purchases_with_no_badge_paid_event
    check (not with_no_badge or product = 'paid_event');
