-- Stripe-Checkout (docs/superpowers/specs/2026-12-08-stripe-checkout-design.md).
-- Additiv - der alte Code ignoriert Tabelle und Spalte.
-- REIHENFOLGE: Darf VOR dem Deploy des neuen Codes laufen (nichts Bestehendes
-- wird verändert); der neue Code braucht sie aber, sobald er deployt ist.
--
-- purchases: ein Eintrag pro Stripe-Checkout (Bestellnummer = id). Der Kauf
-- bleibt als Nachweis erhalten, wenn Konto oder Event gelöscht werden
-- (user_id / event_id: on delete set null). livemode trennt Testkäufe
-- (Sandbox) von echten, weil lokal die App gegen die Produktions-DB läuft.
create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  product text not null
    check (product in ('paid_event', 'event_upgrade', 'theme', 'no_badge')),
  event_id uuid references public.events (id) on delete set null,
  theme text,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'refunded', 'expired')),
  fulfillment text
    check (fulfillment in ('unlocked', 'credit', 'no_effect')),
  livemode boolean not null,
  stripe_session_id text unique,
  stripe_payment_intent_id text unique,
  amount_cents integer,
  currency text,
  return_path text not null,
  locale text not null,
  consent_waiver_at timestamptz not null,
  consent_minor_at timestamptz not null,
  paid_at timestamptz,
  confirmation_sent_at timestamptz,
  refunded_at timestamptz,
  withdrawal_requested_at timestamptz,
  created_at timestamptz not null default now()
);
create index purchases_user_id_idx on public.purchases (user_id);

-- Like guests/reviews: RLS on without policies - only the server's database
-- connection reads and writes this table.
alter table public.purchases enable row level security;

-- Zeilen aus echten Käufen tragen source = 'stripe' und verweisen auf den Kauf.
alter table public.user_entitlements
  add column purchase_id uuid references public.purchases (id) on delete set null;
