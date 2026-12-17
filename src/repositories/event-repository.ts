import { and, desc, eq, max, min } from "drizzle-orm";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/config";
import { eventLocale } from "@/i18n/request-locale";
import { getDb } from "@/db";
import { datePollOptions, events, userEntitlements } from "@/db/schema";
import { isDateMode, todayInBerlin } from "@/lib/date-poll";
import type { LifecycleInput } from "@/lib/event-lifecycle";
import type { GuestCheckbox } from "@/lib/guest-checkboxes";
import { displayedLogoUrl } from "@/lib/event-logo";
import { isEventPlan, type EventPlan } from "@/lib/event-plan";
import type { EventStyle } from "@/lib/event-style";
import { FREE_EVENT_FEATURE } from "@/lib/features";
import type { LifecycleMail } from "@/lib/lifecycle-mails";
import { slugKeyOf } from "@/lib/slug";
import { findOldestUnusedCreditId, findUnusedPurchaseCreditId, lockUserLedger } from "@/repositories/entitlement-repository";

export type EventRow = typeof events.$inferSelect;

// Finds an event by the address it was opened with: the current address
// first, otherwise by its key (the last part) - so links from before a
// rename still work. Callers redirect when event.slug differs.
export async function getEventByAddress(address: string): Promise<EventRow | undefined> {
  const [exact] = await getDb().select().from(events).where(eq(events.slug, address));
  if (exact) return exact;
  const [byKey] = await getDb()
    .select()
    .from(events)
    .where(eq(events.slugKey, slugKeyOf(address)));
  return byKey;
}

export async function getEventAddress(
  id: string,
  ownerId: string,
): Promise<{ slug: string; slugKey: string | null; slugName: string | null } | undefined> {
  const [event] = await getDb()
    .select({ slug: events.slug, slugKey: events.slugKey, slugName: events.slugName })
    .from(events)
    .where(and(eq(events.id, id), eq(events.ownerId, ownerId)));
  return event;
}

// The event's language (see src/i18n/request-locale.ts); German when the
// event doesn't exist or holds an unexpected value.
export async function getEventLanguage(id: string): Promise<Locale> {
  const [event] = await getDb()
    .select({ language: events.language })
    .from(events)
    .where(eq(events.id, id));
  return event ? eventLocale(event) : DEFAULT_LOCALE;
}

export async function eventExistsById(id: string): Promise<boolean> {
  const [event] = await getDb()
    .select({ id: events.id })
    .from(events)
    .where(eq(events.id, id));
  return !!event;
}

// Returns undefined when the event does not exist, distinct from a null
// ownerId (an event that exists but has no recorded owner).
export async function getEventOwnerId(id: string): Promise<string | null | undefined> {
  const [event] = await getDb()
    .select({ ownerId: events.ownerId })
    .from(events)
    .where(eq(events.id, id));
  return event ? event.ownerId : undefined;
}

// The event's "Checkboxen für Gäste" ([] for an unknown event).
export async function getEventGuestCheckboxes(id: string): Promise<GuestCheckbox[]> {
  const [event] = await getDb()
    .select({ guestCheckboxes: events.guestCheckboxes })
    .from(events)
    .where(eq(events.id, id));
  return event?.guestCheckboxes ?? [];
}

// Owner, plan and the Berlin day the event was created - what the date
// rules of a plan need. An unexpected plan value counts as "free".
// Undefined when the event does not exist.
export async function getEventPlanInfo(
  id: string,
): Promise<{ ownerId: string | null; plan: EventPlan; createdOn: string } | undefined> {
  const [event] = await getDb()
    .select({ ownerId: events.ownerId, plan: events.plan, createdAt: events.createdAt })
    .from(events)
    .where(eq(events.id, id));
  if (!event) return undefined;
  return {
    ownerId: event.ownerId,
    plan: isEventPlan(event.plan) ? event.plan : "free",
    createdOn: todayInBerlin(event.createdAt),
  };
}

// What the lifecycle (Stichtag) is computed from: the event's date, its
// creation day and the latest poll proposal. Undefined when the event does
// not exist.
export async function getLifecycleInput(id: string): Promise<LifecycleInput | undefined> {
  const [event] = await getDb()
    .select({
      dateMode: events.dateMode,
      eventDate: events.eventDate,
      eventEndDate: events.eventEndDate,
      createdAt: events.createdAt,
    })
    .from(events)
    .where(eq(events.id, id));
  if (!event) return undefined;
  const [latest] = await getDb()
    .select({ latest: max(datePollOptions.date) })
    .from(datePollOptions)
    .where(eq(datePollOptions.eventId, id));
  return {
    dateMode: isDateMode(event.dateMode) ? event.dateMode : "unknown",
    eventDate: event.eventDate,
    eventEndDate: event.eventEndDate,
    createdOn: todayInBerlin(event.createdAt),
    latestPollDate: latest?.latest ?? null,
  };
}

export type EventNotificationInfo = { ownerId: string | null; title: string; slug: string };

export async function getEventForNotification(
  id: string,
): Promise<EventNotificationInfo | undefined> {
  const [event] = await getDb()
    .select({ ownerId: events.ownerId, title: events.title, slug: events.slug })
    .from(events)
    .where(eq(events.id, id));
  return event;
}

export type EventLogoReportInfo = {
  id: string;
  ownerId: string | null;
  title: string;
  slug: string;
  language: string;
  logoUrl: string | null;
  plan: string;
};

// What "Verstoß melden" needs: the event's current logo (a logo report always
// points at one image), its plan (only a paid event shows it), its owner
// (informed on removal) and its language (the reporter's mails).
export async function getEventForLogoReport(id: string): Promise<EventLogoReportInfo | undefined> {
  const [event] = await getDb()
    .select({
      id: events.id,
      ownerId: events.ownerId,
      title: events.title,
      slug: events.slug,
      language: events.language,
      logoUrl: events.logoUrl,
      plan: events.plan,
    })
    .from(events)
    .where(eq(events.id, id));
  return event;
}

export type EventAccessRow = {
  id: string;
  ownerId: string | null;
  accessPassword: string | null;
  title: string;
  slug: string;
};

// What the password protection needs: who owns the event, its password
// (null = open) and what a locked visitor may see (title) or be sent (slug).
export async function getEventAccessInfo(id: string): Promise<EventAccessRow | undefined> {
  const [event] = await getDb()
    .select({
      id: events.id,
      ownerId: events.ownerId,
      accessPassword: events.accessPassword,
      title: events.title,
      slug: events.slug,
    })
    .from(events)
    .where(eq(events.id, id));
  return event;
}

export type EventListRow = LifecycleInput & {
  id: string;
  slug: string;
  title: string;
  theme: string;
  plan: EventPlan;
  /** Own logo of a paid event; null otherwise (a refunded event shows its design). */
  logoUrl: string | null;
};

// The owner's events with what the "Meine Events" list needs: the plan and
// everything the Stichtag is computed from (incl. the latest poll proposal,
// joined in one query instead of one per event).
export async function getEventsByOwner(ownerId: string): Promise<EventListRow[]> {
  const latestPoll = getDb()
    .select({ eventId: datePollOptions.eventId, latest: max(datePollOptions.date).as("latest_poll_date") })
    .from(datePollOptions)
    .groupBy(datePollOptions.eventId)
    .as("latest_poll");
  const rows = await getDb()
    .select({
      id: events.id,
      slug: events.slug,
      title: events.title,
      theme: events.theme,
      plan: events.plan,
      logoUrl: events.logoUrl,
      dateMode: events.dateMode,
      eventDate: events.eventDate,
      eventEndDate: events.eventEndDate,
      createdAt: events.createdAt,
      latestPollDate: latestPoll.latest,
    })
    .from(events)
    .leftJoin(latestPoll, eq(latestPoll.eventId, events.id))
    .where(eq(events.ownerId, ownerId))
    .orderBy(desc(events.createdAt));
  return rows.map(({ createdAt, ...row }) => {
    const plan = isEventPlan(row.plan) ? row.plan : "free";
    return {
      ...row,
      plan,
      logoUrl: displayedLogoUrl({ plan, logoUrl: row.logoUrl }),
      dateMode: isDateMode(row.dateMode) ? row.dateMode : "unknown",
      createdOn: todayInBerlin(createdAt),
    };
  });
}

export type LifecycleJobRow = LifecycleInput & {
  pollStartedOn: string | null;
  id: string;
  ownerId: string | null;
  title: string;
  slug: string;
  deletionNoticeSentAt: Date | null;
  dateReminderSentAt: Date | null;
};

// Every event with what the daily lifecycle job needs: the Stichtag inputs
// (latest poll proposal joined in one query, as in getEventsByOwner), the
// owner and the mail-sent marks.
export async function getAllLifecycleRows(): Promise<LifecycleJobRow[]> {
  const latestPoll = getDb()
    .select({
      eventId: datePollOptions.eventId,
      latest: max(datePollOptions.date).as("latest_poll_date"),
      startedAt: min(datePollOptions.createdAt).as("poll_started_at"),
    })
    .from(datePollOptions)
    .groupBy(datePollOptions.eventId)
    .as("latest_poll");
  const rows = await getDb()
    .select({
      id: events.id,
      ownerId: events.ownerId,
      title: events.title,
      slug: events.slug,
      dateMode: events.dateMode,
      eventDate: events.eventDate,
      eventEndDate: events.eventEndDate,
      createdAt: events.createdAt,
      latestPollDate: latestPoll.latest,
      pollStartedAt: latestPoll.startedAt,
      deletionNoticeSentAt: events.deletionNoticeSentAt,
      dateReminderSentAt: events.dateReminderSentAt,
    })
    .from(events)
    .leftJoin(latestPoll, eq(latestPoll.eventId, events.id));
  return rows.map(({ createdAt, pollStartedAt, ...row }) => ({
    ...row,
    dateMode: isDateMode(row.dateMode) ? row.dateMode : "unknown",
    createdOn: todayInBerlin(createdAt),
    // The poll's clock starts with its earliest proposal; "Abstimmung neu
    // machen" replaces all of them and so restarts it.
    pollStartedOn: pollStartedAt ? todayInBerlin(new Date(pollStartedAt)) : null,
  }));
}

// Notes that a lifecycle mail went out. Both reminders share one mark.
export async function markMailSent(id: string, kind: LifecycleMail): Promise<void> {
  const now = new Date();
  await getDb()
    .update(events)
    .set(kind === "deletion_notice" ? { deletionNoticeSentAt: now } : { dateReminderSentAt: now })
    .where(eq(events.id, id));
}

// For the lifecycle job (no owner check); guests, poll options and votes
// go with the event through their foreign keys.
export async function deleteEventById(id: string): Promise<void> {
  await getDb().delete(events).where(eq(events.id, id));
}

// Undefined when the event does not exist or belongs to someone else.
export async function getEventTheme(id: string, ownerId: string): Promise<string | undefined> {
  const [event] = await getDb()
    .select({ theme: events.theme })
    .from(events)
    .where(and(eq(events.id, id), eq(events.ownerId, ownerId)));
  return event?.theme;
}

// The stored "Schriften & Farben"; undefined when the event does not exist
// or belongs to someone else.
export async function getEventStyle(id: string, ownerId: string): Promise<EventStyle | undefined> {
  const [event] = await getDb()
    .select({ style: events.style })
    .from(events)
    .where(and(eq(events.id, id), eq(events.ownerId, ownerId)));
  return event?.style;
}

// The four date/time columns, for validating a change to some of them
// against the rest. Undefined when the event does not exist or belongs to
// someone else.
export async function getEventSchedule(
  id: string,
  ownerId: string,
): Promise<
  | { eventDate: string | null; eventEndDate: string | null; eventStartTime: string | null; eventEndTime: string | null }
  | undefined
> {
  const [event] = await getDb()
    .select({
      eventDate: events.eventDate,
      eventEndDate: events.eventEndDate,
      eventStartTime: events.eventStartTime,
      eventEndTime: events.eventEndTime,
    })
    .from(events)
    .where(and(eq(events.id, id), eq(events.ownerId, ownerId)));
  return event;
}

// Creates the event and uses up its quota in one transaction: the free
// event gets its ledger row, a paid event consumes the oldest unused credit
// - or, created right after a payment, exactly the credit that purchase
// granted ("no_quota" when it is gone). The per-owner advisory lock serialises concurrent creations, so the quota
// re-checked here can't be used twice. "no_quota" = nothing left by now.
export async function createEvent(input: {
  ownerId: string;
  slug: string;
  slugKey: string;
  slugName: string;
  theme: string;
  title: string;
  accessPassword: string | null;
  dateMode: string;
  plan: EventPlan;
  language: Locale;
  guestCheckboxes: GuestCheckbox[];
  creditPurchaseId?: string;
}): Promise<{ id: string; slug: string } | "no_quota"> {
  return getDb().transaction(async (tx) => {
    await lockUserLedger(tx, input.ownerId);

    let creditId: string | null = null;
    if (input.plan === "free") {
      const [used] = await tx
        .select({ id: userEntitlements.id })
        .from(userEntitlements)
        .where(and(eq(userEntitlements.userId, input.ownerId), eq(userEntitlements.feature, FREE_EVENT_FEATURE)))
        .limit(1);
      if (used) return "no_quota";
    } else {
      creditId = input.creditPurchaseId
        ? await findUnusedPurchaseCreditId(tx, input.ownerId, input.creditPurchaseId)
        : await findOldestUnusedCreditId(tx, input.ownerId);
      if (!creditId) return "no_quota";
    }

    // Every other field starts empty - the owner fills them in via the
    // inline-editable fields on the event page (placeholders guide them
    // there); only name and theme are picked up front.
    const [created] = await tx
      .insert(events)
      .values({
        ownerId: input.ownerId,
        slug: input.slug,
        slugKey: input.slugKey,
        slugName: input.slugName,
        theme: input.theme,
        kicker: "",
        title: input.title,
        greeting: "",
        dateLabel: "",
        timeLabel: "",
        locationLabel: "",
        defaultArrivalTime: "",
        eventDate: null,
        eventEndDate: null,
        eventStartTime: null,
        eventEndTime: null,
        contactName: "",
        contactPhone: "",
        contactEmail: "",
        accessPassword: input.accessPassword,
        guestCheckboxes: input.guestCheckboxes,
        dateMode: input.dateMode,
        plan: input.plan,
        language: input.language,
      })
      .returning({ id: events.id, slug: events.slug });

    const consumedAt = new Date();
    if (creditId === null) {
      await tx.insert(userEntitlements).values({
        userId: input.ownerId,
        feature: FREE_EVENT_FEATURE,
        quantity: 1,
        consumedEventId: created.id,
        consumedAt,
      });
    } else {
      await tx
        .update(userEntitlements)
        .set({ consumedEventId: created.id, consumedAt })
        .where(eq(userEntitlements.id, creditId));
    }
    return created;
  });
}

export async function updateEvent(
  id: string,
  ownerId: string,
  fields: Partial<typeof events.$inferInsert>,
): Promise<EventRow | undefined> {
  const [updated] = await getDb()
    .update(events)
    .set({ ...fields, updatedAt: new Date() })
    .where(and(eq(events.id, id), eq(events.ownerId, ownerId)))
    .returning();
  return updated;
}

export async function deleteEvent(
  id: string,
  ownerId: string,
): Promise<{ id: string; logoUrl: string | null } | undefined> {
  const [deleted] = await getDb()
    .delete(events)
    .where(and(eq(events.id, id), eq(events.ownerId, ownerId)))
    .returning({ id: events.id, logoUrl: events.logoUrl });
  return deleted;
}

// Every event with its owner and stored logo, for the daily sweep of
// uploaded images that no event refers to any more.
export async function getAllLogoRefs(): Promise<
  { id: string; ownerId: string | null; logoUrl: string | null }[]
> {
  return getDb()
    .select({ id: events.id, ownerId: events.ownerId, logoUrl: events.logoUrl })
    .from(events);
}

// Plan and stored own logo of an event the user owns. Undefined when the
// event does not exist or belongs to someone else.
export async function getEventLogoInfo(
  id: string,
  ownerId: string,
): Promise<{ plan: EventPlan; logoUrl: string | null } | undefined> {
  const [event] = await getDb()
    .select({ plan: events.plan, logoUrl: events.logoUrl })
    .from(events)
    .where(and(eq(events.id, id), eq(events.ownerId, ownerId)));
  if (!event) return undefined;
  return { plan: isEventPlan(event.plan) ? event.plan : "free", logoUrl: event.logoUrl };
}

// Sets (or, with null/null, clears) the own logo and the time the rights
// were confirmed. False when the event is not the user's.
export async function setEventLogo(
  id: string,
  ownerId: string,
  logoUrl: string | null,
  confirmedAt: Date | null,
): Promise<boolean> {
  const updated = await getDb()
    .update(events)
    .set({ logoUrl, logoRightsConfirmedAt: confirmedAt })
    .where(and(eq(events.id, id), eq(events.ownerId, ownerId)))
    .returning({ id: events.id });
  return updated.length > 0;
}

// Compare-and-set clear: only when the event still carries exactly this
// image. False when it was replaced or removed in the meantime.
export async function clearEventLogoIf(
  id: string,
  ownerId: string,
  expectedUrl: string,
): Promise<boolean> {
  const updated = await getDb()
    .update(events)
    .set({ logoUrl: null, logoRightsConfirmedAt: null })
    .where(and(eq(events.id, id), eq(events.ownerId, ownerId), eq(events.logoUrl, expectedUrl)))
    .returning({ id: events.id });
  return updated.length > 0;
}
