import { sql } from "drizzle-orm";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@/i18n/config";
import { getDb } from "@/db";

type AuthUserRow = {
  name: string | null;
  email: string | null;
  locale?: string | null;
  feedback_mails?: string | null;
};

// The display name is the metadata's `name` (same as getAccountName in
// lib/account.ts); blank counts as missing.
const nameColumn = sql`nullif(trim(raw_user_meta_data ->> 'name'), '') as name`;

// auth.users is Supabase-managed (outside src/db/schema.ts), so this reads
// it directly through the same DB connection rather than via Drizzle's
// query builder.
export async function getUserDisplayName(userId: string): Promise<string | null> {
  const rows = (await getDb().execute(
    sql`select ${nameColumn}, email from auth.users where id = ${userId}`,
  )) as unknown as AuthUserRow[];

  // Shown publicly (event info page): never fall back to the email address.
  return rows[0]?.name ?? null;
}

// Deletes the account itself. events, guests, user_entitlements, profiles,
// identities and sessions reference auth.users with `on delete cascade`, so
// everything the user owns goes with it.
export async function deleteUser(userId: string): Promise<void> {
  await getDb().execute(sql`delete from auth.users where id = ${userId}`);
}

// `locale`: the account language (user metadata, see lib/account.ts) - the
// language of the mails we send the owner. German when not set.
// `feedbackMails`: false once the owner unsubscribed from feedback mails
// (metadata feedback_mails = false); missing counts as true.
export type UserContact = { name: string | null; email: string | null; locale: Locale; feedbackMails: boolean };

export async function getUserContact(userId: string): Promise<UserContact | null> {
  const rows = (await getDb().execute(
    sql`select ${nameColumn}, email, raw_user_meta_data ->> 'locale' as locale,
        raw_user_meta_data ->> 'feedback_mails' as feedback_mails
        from auth.users where id = ${userId}`,
  )) as unknown as AuthUserRow[];

  const row = rows[0];
  if (!row) return null;
  return {
    name: row.name,
    email: row.email,
    locale: isLocale(row.locale) ? row.locale : DEFAULT_LOCALE,
    feedbackMails: row.feedback_mails !== "false",
  };
}

// "Keine Feedback-Mails mehr" (unsubscribe link). A missing account is fine -
// there is nothing left to mail.
export async function disableFeedbackMails(userId: string): Promise<void> {
  await getDb().execute(
    sql`update auth.users
        set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"feedback_mails": false}'::jsonb
        where id = ${userId}`,
  );
}

// --- Feedback mail (one per account, the day after sign-up) -------------------
// Both marks live in app_metadata: unlike user_metadata, users cannot change
// it themselves (so no second feedback by clearing the mark).

// Accounts the feedback mail is due for on `today` (YYYY-MM-DD, Berlin):
// e-mail confirmed and AGB accepted before today, not yet asked, no feedback
// sent and not unsubscribed. No upper bound, so a skipped day is caught up.
export async function getUsersDueForFeedbackRequest(today: string): Promise<string[]> {
  const rows = (await getDb().execute(
    sql`select id from auth.users
        where email is not null
          and email_confirmed_at < ((${today}::date)::timestamp at time zone 'Europe/Berlin')
          and (raw_user_meta_data ->> 'terms_accepted_at') is not null
          and (raw_user_meta_data ->> 'terms_accepted_at')::timestamptz
            < ((${today}::date)::timestamp at time zone 'Europe/Berlin')
          and coalesce(raw_user_meta_data ->> 'feedback_mails', 'true') <> 'false'
          and (raw_app_meta_data ->> 'feedback_request_sent_at') is null
          and (raw_app_meta_data ->> 'feedback_submitted_at') is null`,
  )) as unknown as { id: string }[];
  return rows.map((row) => row.id);
}

export async function markFeedbackRequestSent(userId: string): Promise<void> {
  await getDb().execute(
    sql`update auth.users
        set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
          || jsonb_build_object('feedback_request_sent_at', now())
        where id = ${userId}`,
  );
}

// What the feedback page needs to know about the account behind a link;
// undefined when the account was deleted.
export async function getFeedbackAccount(
  userId: string,
): Promise<{ name: string | null; submitted: boolean } | undefined> {
  const rows = (await getDb().execute(
    sql`select ${nameColumn}, (raw_app_meta_data ->> 'feedback_submitted_at') is not null as submitted
        from auth.users where id = ${userId}`,
  )) as unknown as { name: string | null; submitted: boolean }[];
  const row = rows[0];
  return row ? { name: row.name, submitted: row.submitted } : undefined;
}
