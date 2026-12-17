import type { Locale } from "@/i18n/config";
import { eventLocale } from "@/i18n/request-locale";
import { formatDateLabel, formatDateRangeLabel, formatDottedDate, formatTimeLabel } from "@/lib/calendar";
import { countYes, isDateMode, todayInBerlin, type DateMode } from "@/lib/date-poll";
import type { DateSettings } from "@/lib/date-poll-form";
import type { EventConfig } from "@/lib/event-config";
import { isEventPlan, latestAllowedDate, type EventPlan } from "@/lib/event-plan";
import type { EventStyle } from "@/lib/event-style";
import { displayedLogoUrl, isLogoUploadAllowed } from "@/lib/event-logo";
import { unlockedThemesFor } from "@/lib/features";
import type { GuestCheckbox } from "@/lib/guest-checkboxes";
import type { InvitationBase } from "@/lib/invitation-text";
import { paymentMode } from "@/lib/payments";
import type { UnlockContext } from "@/lib/products";
import { buildEventShareUrl } from "@/lib/share";
import { THEME_ASSETS, type ThemeKey } from "@/lib/theme-presets";
import type { GuestDto } from "@/lib/types";
import { normalizeArrivalTime } from "@/lib/validation";
import { getPollOptions, getPollVotes } from "@/repositories/date-poll-repository";
import { getEventByAddress } from "@/repositories/event-repository";
import { getUserEntitlements } from "@/services/entitlement-service";
import { getViewerAccess } from "@/services/event-access-service";
import { getEventLifecycle } from "@/services/event-lifecycle-service";
import { listGuestsForEvent } from "@/services/guest-service";

// Everything one viewer may see of an event page, decided in one place:
// the website's event page renders it, the mobile app gets it as JSON
// (GET /api/events/by-slug/[slug]). Owner-only parts (password, design
// picker, date settings) are null for everyone else.

export type EventOverNotice =
  | { isOwner: false; dateLabel: string }
  | { isOwner: true; deletionDateLabel: string };

export type EventViewData = {
  eventId: string;
  slug: string;
  locale: Locale;
  theme: ThemeKey;
  plan: EventPlan;
  dateMode: DateMode;
  isOwner: boolean;
  /** Over or expired: everything is shown, nothing can be changed. */
  readOnly: boolean;
  maxGuests: number | null;
  /** "Checkboxen für Gäste" (see lib/guest-checkboxes). */
  guestCheckboxes: GuestCheckbox[];
  badgeHidden: boolean;
  /** "Schriften & Farben" - only while the event is paid (a refund turns
   *  it free again: the stored style stays but is not applied). */
  style: EventStyle;
  /** The paid event's own logo (already in `config.assets.logo`); null for
   *  the design's logo. A stored logo of a refunded (free) event is ignored. */
  logoUrl: string | null;
  /** Owner only: own logos can be uploaded in this environment. */
  logoUploadAllowed: boolean;
  config: EventConfig;
  /** Owner only. */
  accessPassword: string | null;
  /** Owner only: designs the owner may pick. */
  unlockedThemes: ThemeKey[];
  /** Owner only: what the "Freischalten" dialogs need. */
  unlock: UnlockContext | null;
  /** Owner only: the X at the badge, while the event can still be changed. */
  canRemoveBadge: boolean;
  /** Owner only: what the "Termin" window starts from. */
  dateSettings: DateSettings | null;
  /** Owner only: the event facts for the "Termin steht fest" message. */
  announcement: InvitationBase | null;
  /** Set once the event is over. */
  overNotice: EventOverNotice | null;
  /** Fixed date only; undefined if it couldn't be loaded (the client retries). */
  guests: GuestDto[] | undefined;
};

export type EventView =
  | { status: "notFound" }
  /** Opened with an old address (event renamed since). */
  | { status: "moved"; slug: string }
  /** Long past: only the owner still sees the event. */
  | { status: "expired"; locale: Locale }
  /** Password-protected and neither the owner nor unlocked: only the title. */
  | { status: "locked"; locale: Locale; eventId: string; title: string }
  | ({ status: "ok" } & EventViewData);

export async function getEventView(address: string): Promise<EventView> {
  const event = await getEventByAddress(address);
  if (!event) return { status: "notFound" };
  if (event.slug !== address) return { status: "moved", slug: event.slug };

  // The event page always speaks the event's language.
  const locale = eventLocale(event);

  const { isOwner, hasAccess } = await getViewerAccess(event);
  const lifecycle = await getEventLifecycle(event.id);
  const stage = lifecycle?.stage ?? "active";
  // Checked before the password, whose page would name the event.
  if (stage === "expired" && !isOwner) return { status: "expired", locale };
  if (!hasAccess) return { status: "locked", locale, eventId: event.id, title: event.title };

  const readOnly = stage !== "active";
  // The password only ever goes to the signed-in owner.
  const accessPassword = isOwner ? event.accessPassword : null;
  const theme = event.theme as ThemeKey;
  const plan = isEventPlan(event.plan) ? event.plan : "free";
  const entitlements = isOwner && event.ownerId ? await getUserEntitlements(event.ownerId) : null;
  const unlockedThemes = entitlements ? unlockedThemesFor(entitlements, plan) : [];
  const unlock: UnlockContext | null = entitlements
    ? { eventCredits: entitlements.eventCredits, paymentMode: paymentMode() }
    : null;
  const canRemoveBadge = unlock !== null && !event.badgeHidden && !readOnly;
  const dateMode = isDateMode(event.dateMode) ? event.dateMode : "fixed";
  const eventStartTime = event.eventStartTime ? normalizeArrivalTime(event.eventStartTime) : null;
  const eventEndTime = event.eventEndTime ? normalizeArrivalTime(event.eventEndTime) : null;

  let dateSettings: DateSettings | null = null;
  if (isOwner && !readOnly) {
    const [options, votes] =
      dateMode === "poll" ? await Promise.all([getPollOptions(event.id), getPollVotes(event.id)]) : [[], []];
    dateSettings = {
      mode: dateMode,
      date: event.eventDate,
      endDate: event.eventEndDate,
      startTime: eventStartTime,
      endTime: eventEndTime,
      options: options.map((option) => ({ ...option, yesCount: countYes(option, votes) })),
      voteCount: votes.length,
      plan,
      maxDate: latestAllowedDate(plan, todayInBerlin(event.createdAt)),
    };
  }

  const logoUrl = displayedLogoUrl({ plan, logoUrl: event.logoUrl ?? null });
  const logoUploadAllowed = isOwner && isLogoUploadAllowed(paymentMode(), process.env.VERCEL_ENV);

  const config: EventConfig = {
    kicker: event.kicker,
    title: event.title,
    greeting: event.greeting,
    // Derived from the schedule in the event's language (the stored labels
    // are German); events without a date keep what is stored.
    dateLabel: event.eventDate ? formatDateRangeLabel(event.eventDate, event.eventEndDate, locale) : event.dateLabel,
    timeLabel: event.eventDate ? formatTimeLabel(eventStartTime, eventEndTime, locale) : event.timeLabel,
    locationLabel: event.locationLabel,
    defaultArrivalTime: event.defaultArrivalTime,
    dateMode,
    eventDate: event.eventDate,
    eventEndDate: event.eventEndDate,
    eventStartTime,
    eventEndTime,
    contact: {
      name: event.contactName,
      phone: event.contactPhone,
      email: event.contactEmail,
    },
    assets: { ...THEME_ASSETS[theme], logo: logoUrl ?? THEME_ASSETS[theme].logo },
  };

  const announcement: InvitationBase | null = isOwner
    ? {
        title: config.title,
        location: config.locationLabel,
        contactName: config.contact.name,
        url: buildEventShareUrl(event.slug),
        password: accessPassword,
      }
    : null;

  // Guests are told when the party was, the owner when the event goes.
  let overNotice: EventOverNotice | null = null;
  if (readOnly && lifecycle) {
    overNotice = isOwner
      ? { isOwner: true, deletionDateLabel: formatDottedDate(lifecycle.deletionDate, locale) }
      : {
          isOwner: false,
          dateLabel:
            dateMode === "fixed" && event.eventDate
              ? formatDateRangeLabel(event.eventDate, event.eventEndDate, locale)
              : formatDateLabel(lifecycle.stichtag, locale),
        };
  }

  // The guest list goes out with the page: loading it in the browser after
  // the fact makes the page grow (a big layout shift). If it can't be read
  // here, the client loads it as before and shows the error in the list.
  let guests: GuestDto[] | undefined;
  if (dateMode === "fixed") {
    try {
      guests = await listGuestsForEvent(event.id);
    } catch (error) {
      console.error("Event view: guest list could not be loaded on the server:", error);
    }
  }

  return {
    status: "ok",
    eventId: event.id,
    slug: event.slug,
    locale,
    theme,
    plan,
    dateMode,
    isOwner,
    readOnly,
    maxGuests: event.maxGuests,
    guestCheckboxes: event.guestCheckboxes,
    badgeHidden: event.badgeHidden,
    style: plan === "paid" ? event.style : {},
    logoUrl,
    logoUploadAllowed,
    config,
    accessPassword,
    unlockedThemes,
    unlock,
    canRemoveBadge,
    dateSettings,
    announcement,
    overNotice,
    guests,
  };
}
