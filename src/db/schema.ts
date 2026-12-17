import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  time,
} from "drizzle-orm/pg-core";
import type { EventStyle } from "@/lib/event-style";
import type { GuestCheckbox } from "@/lib/guest-checkboxes";

export const events = pgTable("events", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  ownerId: uuid("owner_id"),
  slug: text("slug").notNull().unique(),
  // Permanent part of the address (see src/lib/slug.ts). Nullable until
  // migration step 2 (supabase/migrations/2026-10-07-2-*) has run.
  slugKey: text("slug_key").unique(),
  // First-name part of the address, fixed at creation ("" = none). Null
  // for events created before it existed.
  slugName: text("slug_name"),
  theme: text("theme").notNull(),
  kicker: text("kicker").notNull(),
  title: text("title").notNull(),
  greeting: text("greeting").notNull(),
  dateLabel: text("date_label").notNull(),
  timeLabel: text("time_label").notNull(),
  locationLabel: text("location_label").notNull(),
  defaultArrivalTime: text("default_arrival_time").notNull(),
  eventDate: date("event_date"),
  // Last day of a multi-day event; null for a single-day event.
  eventEndDate: date("event_end_date"),
  eventStartTime: time("event_start_time"),
  eventEndTime: time("event_end_time"),
  contactName: text("contact_name").notNull(),
  contactPhone: text("contact_phone").notNull(),
  contactEmail: text("contact_email").notNull(),
  // Event password for guests ("Passwortgeschützt"); null = not protected.
  // Plain text on purpose: the owner needs it in the invitation text. Only
  // ever sent to the signed-in owner (see services/event-access-service.ts).
  accessPassword: text("access_password"),
  // Termin-Status: "unknown" | "poll" | "fixed" (see lib/date-poll.ts).
  dateMode: text("date_mode").notNull().default("fixed"),
  // "Teilnehmerzahl begrenzen": max. people incl. companions; null = no limit.
  maxGuests: integer("max_guests"),
  // "Checkboxen für Gäste": up to 5 { id, label } (see lib/guest-checkboxes);
  // the check lives in the migration.
  guestCheckboxes: jsonb("guest_checkboxes").$type<GuestCheckbox[]>().notNull().default([]),
  // "free" | "paid" (see lib/event-plan.ts); the check lives in the migration.
  plan: text("plan").notNull().default("free"),
  // "de" | "en" | "ru" (see src/i18n/config.ts): the language of the event page;
  // the check lives in the migration.
  language: text("language").notNull().default("de"),
  // Expiry mails already sent (null = not yet), see lib/event-lifecycle.ts.
  deletionNoticeSentAt: timestamp("deletion_notice_sent_at", {
    withTimezone: true,
  }),
  dateReminderSentAt: timestamp("date_reminder_sent_at", {
    withTimezone: true,
  }),
  // "Ohne GASTZILLA-Hinweis" (0,99 € per event): hides the GASTZILLA badge.
  badgeHidden: boolean("badge_hidden").notNull().default(false),
  // "Schriften & Farben" of a paid event (see lib/event-style.ts); {} = the
  // design's defaults. Only applied while plan = "paid".
  style: jsonb("style").$type<EventStyle>().notNull().default({}),
  // Own logo (Cloudinary URL, null = the design's logo). Only applied while
  // plan = 'paid'. logoRightsConfirmedAt: host confirmed to hold the rights.
  logoUrl: text("logo_url"),
  logoRightsConfirmedAt: timestamp("logo_rights_confirmed_at", {
    withTimezone: true,
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

// Named EventRecord (not "Event") to avoid shadowing the global DOM Event type.
export type EventRecord = typeof events.$inferSelect;
export type NewEventRecord = typeof events.$inferInsert;

export const guests = pgTable("guests", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  eventId: uuid("event_id").notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  additionalGuests: integer("additional_guests").notNull().default(0),
  additionalGuestNames: text("additional_guest_names")
    .array()
    .notNull()
    .default([]),
  // Null only for a declined guest.
  arrivalTime: time("arrival_time"),
  // Optional end of the arrival window; may be earlier (past midnight).
  arrivalEndTime: time("arrival_end_time"),
  // Optional "Ich bleibe bis" window (both null when not given).
  departureTime: time("departure_time"),
  departureEndTime: time("departure_end_time"),
  bringingSomething: boolean("bringing_something").notNull().default(false),
  bringingDescription: varchar("bringing_description", { length: 1000 }),
  hasMessage: boolean("has_message").notNull().default(false),
  message: varchar("message", { length: 1000 }),
  // "Ich sage ab": times, extra people and "Ich bringe was mit" stay empty.
  declined: boolean("declined").notNull().default(false),
  // Ids of the event's guest checkboxes this guest ticked; ids of removed
  // checkboxes may linger and are never shown.
  checkedBoxes: text("checked_boxes").array().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type Guest = typeof guests.$inferSelect;
export type NewGuest = typeof guests.$inferInsert;

// Terminabstimmung: 2-4 proposals per event while date_mode = 'poll'
// (FK + on delete cascade live in the Supabase migration, like guests).
export const datePollOptions = pgTable("date_poll_options", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  eventId: uuid("event_id").notNull(),
  date: date("date").notNull(),
  // Optional: a proposal may be just a day.
  startTime: time("start_time"),
  endTime: time("end_time"),
  position: integer("position").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// One row per participant: the ticked proposals or "Nichts davon passt".
export const datePollVotes = pgTable("date_poll_votes", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  eventId: uuid("event_id").notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  optionIds: uuid("option_ids").array().notNull().default([]),
  noneFit: boolean("none_fit").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

// One row per unlock (append-only ledger). user_id references auth.users
// (FK + on delete cascade live in the Supabase migration, like events.owner_id
// which is also not modelled as a Drizzle reference).
export const userEntitlements = pgTable("user_entitlements", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  userId: uuid("user_id").notNull(),
  feature: text("feature").notNull(),
  quantity: integer("quantity").notNull().default(1),
  source: text("source").notNull().default("manual"),
  note: text("note"),
  // paid_event / free_event rows: the event that used this credit (null =
  // unused). Deliberately no FK, so the row survives deleting the event.
  consumedEventId: uuid("consumed_event_id"),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  // Stripe purchase that created this row (null for manual rows). FK to
  // purchases (on delete set null) lives in the migration.
  purchaseId: uuid("purchase_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type UserEntitlementRecord = typeof userEntitlements.$inferSelect;

// One row per Stripe checkout (also the order record). user_id references
// auth.users and event_id events, both "on delete set null" (FKs live in the
// migration, like user_entitlements.user_id); checks on product, status and
// fulfillment too. Text columns here, the TypeScript unions live elsewhere.
export const purchases = pgTable("purchases", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  userId: uuid("user_id"),
  product: text("product").notNull(),
  eventId: uuid("event_id"),
  theme: text("theme"),
  status: text("status").notNull().default("pending"),
  fulfillment: text("fulfillment"),
  livemode: boolean("livemode").notNull(),
  stripeSessionId: text("stripe_session_id").unique(),
  stripePaymentIntentId: text("stripe_payment_intent_id").unique(),
  amountCents: integer("amount_cents"),
  currency: text("currency"),
  returnPath: text("return_path").notNull(),
  locale: text("locale").notNull(),
  consentWaiverAt: timestamp("consent_waiver_at", { withTimezone: true }).notNull(),
  consentMinorAt: timestamp("consent_minor_at", { withTimezone: true }).notNull(),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  confirmationSentAt: timestamp("confirmation_sent_at", { withTimezone: true }),
  refundedAt: timestamp("refunded_at", { withTimezone: true }),
  withdrawalRequestedAt: timestamp("withdrawal_requested_at", { withTimezone: true }),
  withdrawalReason: text("withdrawal_reason"),
  // paid_event / event_upgrade: "Ohne GASTZILLA-Hinweis" bought with it (two items, one payment).
  withNoBadge: boolean("with_no_badge").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type PurchaseRecord = typeof purchases.$inferSelect;

// Host reviews for the start page banner. Deliberately no event_id/user_id:
// a review is never tied to an event or account (and outlives the event).
// Checks (rating 1-5, language, status) live in the migration.
export const reviews = pgTable("reviews", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  rating: smallint("rating").notNull(),
  text: varchar("text", { length: 200 }).notNull(),
  displayName: varchar("display_name", { length: 100 }),
  language: text("language").notNull(),
  // "pending" | "approved"
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
});

export type ReviewRecord = typeof reviews.$inferSelect;

// Help chat: AI questions per user and day (Europe/Berlin), for the daily
// limit. Never the question itself. user_id references auth.users (FK +
// on delete cascade live in the migration, like user_entitlements).
export const helpUsage = pgTable(
  "help_usage",
  {
    userId: uuid("user_id").notNull(),
    day: date("day", { mode: "string" }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.userId, table.day] })],
);

// Reports of event content ("Verstoß melden": logo, texts, guest list, other;
// the name is historical). FK to events (on delete cascade), the checks
// (target, reason, status, logo_url only with target "logo") and RLS live in
// the migration.
export const logoReports = pgTable(
  "logo_reports",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    eventId: uuid("event_id").notNull(),
    // "logo" | "texts" | "guests" | "other"; the table holds all reports
    // despite its name.
    target: text("target").notNull().default("logo"),
    // The reported image; only set when target is "logo".
    logoUrl: text("logo_url"),
    // "illegal" | "copyright" | "personal_rights" | "other"
    reason: text("reason").notNull(),
    details: text("details").notNull(),
    reporterName: text("reporter_name").notNull(),
    reporterEmail: text("reporter_email").notNull(),
    locale: text("locale").notNull(),
    // "open" | "removed" | "rejected"
    status: text("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("logo_reports_open_unique")
      .on(table.eventId, sql`lower(${table.reporterEmail})`, table.target)
      .where(sql`${table.status} = 'open'`),
  ],
);

export type LogoReportRecord = typeof logoReports.$inferSelect;
