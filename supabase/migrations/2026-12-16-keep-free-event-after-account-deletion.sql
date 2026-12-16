-- Konto löschen setzt das kostenlose Event nicht zurück.
-- Wer sein kostenloses Event genutzt hat und das Konto löscht, bekommt bei
-- einer neuen Registrierung mit derselben E-Mail-Adresse kein neues - für
-- ein Jahr nach der Löschung (Datenschutzerklärung Abschnitt 17, AGB § 2).
-- Additiv; läuft unabhängig vom Code (Trigger auf auth.users). Das tägliche
-- Aufräumen der abgelaufenen Vermerke macht der Lifecycle-Cron.
--
-- public.used_free_events: nur ein SHA-256-Hash der E-Mail-Adresse
-- (kleingeschrieben, ohne Leerzeichen am Rand) und der Zeitpunkt der
-- Konto-Löschung - keine Adresse, keine Konto-ID.
create table public.used_free_events (
  email_hash text primary key,
  deleted_at timestamptz not null default now()
);

-- Kein Zugriff über die Supabase-API (keine Policies): nur Server und Trigger.
alter table public.used_free_events enable row level security;

create or replace function public.free_event_email_hash(email text)
  returns text
  language sql
  immutable
  set search_path = ''
as $$
  select encode(extensions.digest(lower(trim(email)), 'sha256'), 'hex')
$$;

-- Vor dem Löschen eines Kontos: war das kostenlose Event genutzt, wird der
-- Vermerk unter dem Hash der Adresse behalten (läuft vor dem Cascade auf
-- user_entitlements).
create or replace function public.remember_used_free_event()
  returns trigger
  language plpgsql
  security definer
  set search_path = ''
as $$
begin
  if old.email is not null and exists (
    select 1 from public.user_entitlements
    where user_id = old.id and feature = 'free_event'
  ) then
    insert into public.used_free_events (email_hash)
    values (public.free_event_email_hash(old.email))
    on conflict (email_hash) do update set deleted_at = now();
  end if;
  return old;
end;
$$;

create trigger remember_used_free_event
  before delete on auth.users
  for each row execute function public.remember_used_free_event();

-- Neues Konto mit einer Adresse, deren kostenloses Event innerhalb des
-- letzten Jahres verbraucht wurde: es gilt sofort als genutzt (free_event-
-- Zeile ohne Event, wie beim Ledger üblich).
create or replace function public.restore_used_free_event()
  returns trigger
  language plpgsql
  security definer
  set search_path = ''
as $$
begin
  if new.email is not null and exists (
    select 1 from public.used_free_events
    where email_hash = public.free_event_email_hash(new.email)
      and deleted_at > now() - interval '1 year'
  ) then
    insert into public.user_entitlements (user_id, feature, quantity, source, note)
    values (new.id, 'free_event', 1, 'account_recreated',
            'Kostenloses Event mit einem früheren, gelöschten Konto genutzt')
    on conflict do nothing;
  end if;
  return new;
end;
$$;

create trigger restore_used_free_event
  after insert on auth.users
  for each row execute function public.restore_used_free_event();
