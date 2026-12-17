import { err, type ErrorMessage } from "@/i18n/errors";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/config";
import { formatDateRangeLabel, formatTimeLabel } from "@/lib/calendar";
import { destroyLogo } from "@/lib/cloudinary-logo";
import { todayInBerlin } from "@/lib/date-poll";
import { checkPlanRules, dateWindowError, latestAllowedDate } from "@/lib/event-plan";
import { validateEventStyle, withoutColors, type EventStyle } from "@/lib/event-style";
import { validateGuestCheckboxes, type GuestCheckbox } from "@/lib/guest-checkboxes";
import { buildSlug, generateSlug, slugKeyOf, slugNamePart } from "@/lib/slug";
import type { ThemeKey } from "@/lib/theme-presets";
import {
  isEventFieldKey,
  normalizeArrivalTime,
  validateAccessPassword,
  validateMaxGuests,
  validateEventDate,
  validateEventField,
  validateEventLanguage,
  validateEventSchedule,
  validateEventTime,
  validateNewEventTitle,
  validateTheme,
  type EventFieldKey,
  type EventSchedule,
} from "@/lib/validation";
import {
  createEvent,
  deleteEvent,
  getEventAddress,
  getEventLogoInfo,
  getEventPlanInfo,
  getEventSchedule,
  getEventStyle,
  getEventTheme,
  updateEvent,
  type EventRow,
} from "@/repositories/event-repository";
import { applyDateModeChange, getEventDateMode } from "@/repositories/date-poll-repository";
import { getUserDisplayName } from "@/repositories/user-repository";
import { parseDateModeRequest } from "@/services/date-mode-service";
import { canUseTheme, nextEventPlan, unlockedThemesFor } from "@/lib/features";
import { getUserEntitlements } from "@/services/entitlement-service";
import { denyIfOver } from "@/services/event-lifecycle-service";

const NO_QUOTA_ERROR = err("noQuota");
const THEME_LOCKED_ERROR = err("themeLocked");
const STYLE_LOCKED_ERROR = err("styleLocked");
const NOT_FOUND_ERROR = err("eventNotFound");
const DATE_IN_PAST_ERROR = err("dateInPast");

// A taken address only happens on a (very unlikely) suffix collision, so a
// few fresh suffixes are plenty; more failures mean something else is wrong.
const SLUG_ATTEMPTS = 5;

// Postgres "unique_violation" - drizzle wraps the driver error in `cause`.
function isUniqueViolation(error: unknown): boolean {
  const codeOf = (value: unknown) =>
    typeof value === "object" && value !== null && "code" in value ? value.code : undefined;
  const cause = typeof error === "object" && error !== null && "cause" in error ? error.cause : undefined;
  return codeOf(error) === "23505" || codeOf(cause) === "23505";
}

// DB backstop (see the free-event migration): one 'free_event' ledger row per
// user. Hit only if two requests slip past the ledger lock; it is a used-up
// quota, not a taken address, so it must not trigger the slug retry.
const ONE_FREE_EVENT_INDEX = "user_entitlements_one_free_event";

function isOneFreeEventViolation(error: unknown): boolean {
  const nameOf = (value: unknown) => {
    if (typeof value !== "object" || value === null) return undefined;
    // postgres-js: constraint_name, node-postgres: constraint.
    if ("constraint_name" in value) return value.constraint_name;
    if ("constraint" in value) return value.constraint;
    return undefined;
  };
  const cause = typeof error === "object" && error !== null && "cause" in error ? error.cause : undefined;
  return isUniqueViolation(error) && (nameOf(error) === ONE_FREE_EVENT_INDEX || nameOf(cause) === ONE_FREE_EVENT_INDEX);
}

export type EventServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: ErrorMessage };

export async function createEventForOwner(
  ownerId: string,
  input: {
    theme: unknown;
    title: unknown;
    accessPassword?: unknown;
    date?: unknown;
    paid?: unknown;
    language?: unknown;
    guestCheckboxes?: unknown;
  },
  // Right after a payment ("Weiteres Event"): spend exactly the credit that
  // purchase granted, never an older one. Not taken from request bodies.
  options: { creditPurchaseId?: string } = {},
): Promise<EventServiceResult<{ slug: string }>> {
  const themeValidation = validateTheme(input.theme);
  if (!themeValidation.ok) {
    return { ok: false, status: 400, error: themeValidation.error };
  }
  const theme = themeValidation.value;

  const titleValidation = validateNewEventTitle(input.title);
  if (!titleValidation.ok) {
    return { ok: false, status: 400, error: titleValidation.error };
  }

  const passwordValidation = validateAccessPassword(input.accessPassword ?? null);
  if (!passwordValidation.ok) {
    return { ok: false, status: 400, error: passwordValidation.error };
  }

  const languageValidation = validateEventLanguage(input.language ?? DEFAULT_LOCALE);
  if (!languageValidation.ok) {
    return { ok: false, status: 400, error: languageValidation.error };
  }

  const checkboxesValidation = validateGuestCheckboxes(input.guestCheckboxes);
  if (!checkboxesValidation.ok) {
    return { ok: false, status: 400, error: checkboxesValidation.error };
  }

  // The event starts without a date; the chosen mode is applied right after
  // creating it (nothing can be lost on a brand-new event).
  const today = todayInBerlin();
  const dateValidation = parseDateModeRequest(input.date, [], today);
  if (!dateValidation.ok) {
    return { ok: false, status: 400, error: dateValidation.error };
  }
  const { request, schedule } = dateValidation.value;

  // The free event goes first unless a paid one is asked for; the plan
  // decides which date modes, how far ahead and which themes are allowed.
  const entitlements = await getUserEntitlements(ownerId);
  const plan = nextEventPlan(entitlements, input.paid === true);
  if (!plan) {
    return { ok: false, status: 403, error: NO_QUOTA_ERROR };
  }
  const planViolation = checkPlanRules(plan, today, request);
  if (planViolation) {
    return { ok: false, status: planViolation.status, error: planViolation.error };
  }
  if (!canUseTheme({ unlockedThemes: unlockedThemesFor(entitlements, plan) }, theme)) {
    return { ok: false, status: 403, error: THEME_LOCKED_ERROR };
  }

  const ownerName = await getUserDisplayName(ownerId);
  // createEvent re-checks the quota under a lock ("no_quota" when another
  // request used it up in the meantime).
  let created: { id: string; slug: string } | "no_quota" | null = null;
  for (let attempt = 1; created === null; attempt++) {
    try {
      const { slug, key, namePart } = generateSlug({ title: titleValidation.value, ownerName });
      created = await createEvent({
        ownerId,
        slug,
        slugKey: key,
        slugName: namePart,
        theme,
        title: titleValidation.value,
        accessPassword: passwordValidation.value,
        dateMode: "unknown",
        plan,
        language: languageValidation.value,
        guestCheckboxes: checkboxesValidation.value,
        ...(options.creditPurchaseId && plan === "paid" ? { creditPurchaseId: options.creditPurchaseId } : {}),
      });
    } catch (error) {
      if (isOneFreeEventViolation(error)) created = "no_quota";
      else if (!isUniqueViolation(error) || attempt >= SLUG_ATTEMPTS) throw error;
    }
  }
  if (created === "no_quota") {
    return { ok: false, status: 403, error: NO_QUOTA_ERROR };
  }

  if (request.mode !== "unknown") {
    await applyDateModeChange(created.id, ownerId, {
      mode: request.mode,
      schedule,
      plan: {
        clearGuests: false,
        clearPoll: false,
        newOptions: request.mode === "poll" && "proposals" in request ? request.proposals : [],
        transferOptionId: null,
        lostGuests: 0,
        lostVotes: 0,
      },
      transferGuests: [],
    });
  }
  return { ok: true, data: { slug: created.slug } };
}

export async function updateEventForOwner(
  id: string,
  ownerId: string,
  body: Record<string, unknown>,
): Promise<EventServiceResult<EventRow>> {
  // An event that is over is read-only (the owner can still delete it).
  const over = await denyIfOver(id);
  if (over) return over;

  const updates: Partial<Record<EventFieldKey, string>> = {};
  let themeUpdate: ThemeKey | undefined;
  let languageUpdate: Locale | undefined;
  // undefined = not part of this request; null = protection switched off.
  let passwordUpdate: string | null | undefined;
  // undefined = not part of this request; null = no seat limit.
  let capacityUpdate: number | null | undefined;
  // undefined = not part of this request; otherwise the whole new list.
  let checkboxesUpdate: GuestCheckbox[] | undefined;
  // undefined = not part of this request; otherwise the whole new style.
  let styleUpdate: EventStyle | undefined;
  // Only the date/time fields present in the request; merged with the
  // stored ones below so the rules between them can be checked.
  const scheduleChanges: Partial<EventSchedule> = {};

  for (const [key, rawValue] of Object.entries(body)) {
    if (key === "style") {
      const validation = validateEventStyle(rawValue);
      if (!validation.ok) {
        return { ok: false, status: 400, error: validation.error };
      }
      styleUpdate = validation.value;
      continue;
    }
    if (key === "guestCheckboxes") {
      const validation = validateGuestCheckboxes(rawValue);
      if (!validation.ok) {
        return { ok: false, status: 400, error: validation.error };
      }
      checkboxesUpdate = validation.value;
      continue;
    }
    if (key === "maxGuests") {
      const validation = validateMaxGuests(rawValue);
      if (!validation.ok) {
        return { ok: false, status: 400, error: validation.error };
      }
      capacityUpdate = validation.value;
      continue;
    }
    if (key === "accessPassword") {
      const validation = validateAccessPassword(rawValue);
      if (!validation.ok) {
        return { ok: false, status: 400, error: validation.error };
      }
      passwordUpdate = validation.value;
      continue;
    }
    if (key === "language") {
      const validation = validateEventLanguage(rawValue);
      if (!validation.ok) {
        return { ok: false, status: 400, error: validation.error };
      }
      languageUpdate = validation.value;
      continue;
    }
    if (key === "theme") {
      const validation = validateTheme(rawValue);
      if (!validation.ok) {
        return { ok: false, status: 400, error: validation.error };
      }
      themeUpdate = validation.value;
      continue;
    }
    if (key === "eventDate" || key === "eventEndDate") {
      const validation = validateEventDate(rawValue);
      if (!validation.ok) {
        return { ok: false, status: 400, error: validation.error };
      }
      scheduleChanges[key] = validation.value;
      continue;
    }
    if (key === "eventStartTime" || key === "eventEndTime") {
      const validation = validateEventTime(rawValue);
      if (!validation.ok) {
        return { ok: false, status: 400, error: validation.error };
      }
      scheduleChanges[key] = validation.value;
      continue;
    }
    if (!isEventFieldKey(key)) continue;
    const validation = validateEventField(key, rawValue);
    if (!validation.ok) {
      return { ok: false, status: 400, error: validation.error };
    }
    updates[key] = validation.value;
  }

  // Date and time are checked as a whole ("bis" never before "von", an
  // earlier end time only on a later end date), so the stored values fill in
  // whatever this request doesn't change. Both labels are derived from the
  // resulting schedule.
  // While the date is open or being voted on, it is set in the dialog.
  if (Object.keys(scheduleChanges).length > 0 && (await getEventDateMode(id)) !== "fixed") {
    return { ok: false, status: 409, error: err("dateTimeInSettings") };
  }
  // A fixed event keeps a date; "no date yet" is a different mode that is
  // switched in the dialog (it has other plan rules and another Stichtag).
  if (scheduleChanges.eventDate === null) {
    return { ok: false, status: 400, error: err("dateRequired") };
  }

  let schedule: EventSchedule | undefined;
  if (Object.keys(scheduleChanges).length > 0) {
    const stored = await getEventSchedule(id, ownerId);
    if (!stored) {
      return { ok: false, status: 404, error: err("eventNotFound") };
    }
    const validation = validateEventSchedule({
      eventDate: stored.eventDate,
      eventEndDate: stored.eventEndDate,
      eventStartTime: stored.eventStartTime ? normalizeArrivalTime(stored.eventStartTime) : null,
      eventEndTime: stored.eventEndTime ? normalizeArrivalTime(stored.eventEndTime) : null,
      ...scheduleChanges,
    });
    if (!validation.ok) {
      return { ok: false, status: 400, error: validation.error };
    }
    schedule = validation.value;

    // A changed day must not lie in the past nor beyond the plan's window.
    // Only days that actually change are checked, so changing a time (or
    // re-sending the same day) of an event that is already over keeps working.
    const changedDays = [
      schedule.eventDate !== stored.eventDate ? schedule.eventDate : null,
      schedule.eventEndDate !== stored.eventEndDate ? schedule.eventEndDate : null,
    ].filter((day): day is string => day !== null);
    if (changedDays.length > 0) {
      const info = await getEventPlanInfo(id);
      if (!info || info.ownerId !== ownerId) {
        return { ok: false, status: 404, error: NOT_FOUND_ERROR };
      }
      if (changedDays.some((day) => day < todayInBerlin())) {
        return { ok: false, status: 400, error: DATE_IN_PAST_ERROR };
      }
      const latest = latestAllowedDate(info.plan, info.createdOn);
      if (changedDays.some((day) => day > latest)) {
        return { ok: false, status: 400, error: dateWindowError(info.plan) };
      }
    }
    updates.dateLabel = formatDateRangeLabel(schedule.eventDate, schedule.eventEndDate, "de");
    updates.timeLabel = formatTimeLabel(schedule.eventStartTime, schedule.eventEndTime, "de");
  }

  const hasAnyUpdate =
    Object.keys(updates).length > 0 ||
    themeUpdate !== undefined ||
    languageUpdate !== undefined ||
    passwordUpdate !== undefined ||
    capacityUpdate !== undefined ||
    checkboxesUpdate !== undefined ||
    styleUpdate !== undefined;

  if (!hasAnyUpdate) {
    return { ok: false, status: 400, error: err("noValidField") };
  }

  // Fonts and colors are part of a paid event.
  if (styleUpdate !== undefined) {
    const info = await getEventPlanInfo(id);
    if (!info || info.ownerId !== ownerId) {
      return { ok: false, status: 404, error: NOT_FOUND_ERROR };
    }
    if (info.plan !== "paid") {
      return { ok: false, status: 403, error: STYLE_LOCKED_ERROR };
    }
  }

  // Only a theme that actually changes is checked, so grandfathered events
  // keep their (now premium) theme even if a client re-sends it unchanged.
  let clearLogo = false;
  if (themeUpdate !== undefined) {
    const currentTheme = await getEventTheme(id, ownerId);
    if (currentTheme === undefined) {
      return { ok: false, status: 404, error: err("eventNotFound") };
    }
    if (themeUpdate !== currentTheme) {
      const info = await getEventPlanInfo(id);
      if (!info || info.ownerId !== ownerId) {
        return { ok: false, status: 404, error: NOT_FOUND_ERROR };
      }
      const entitlements = await getUserEntitlements(ownerId);
      if (!canUseTheme({ unlockedThemes: unlockedThemesFor(entitlements, info.plan) }, themeUpdate)) {
        return { ok: false, status: 403, error: THEME_LOCKED_ERROR };
      }
      // A new design brings its own palette: custom colors go, fonts and
      // sizes stay - unless this request sends a style of its own.
      if (styleUpdate === undefined) {
        const currentStyle = await getEventStyle(id, ownerId);
        if (currentStyle && (currentStyle.accentColor || currentStyle.textColor || currentStyle.detailsColor)) {
          styleUpdate = withoutColors(currentStyle);
        }
      }
      // The own logo belongs to the design it was made for: a new design
      // takes it away (the image itself is destroyed after saving).
      const logoInfo = await getEventLogoInfo(id, ownerId);
      clearLogo = logoInfo?.logoUrl != null;
    }
  }

  // A new title moves the address along - same key, so old links still find
  // the event and get redirected (see getEventByAddress), and the same name
  // part as at creation, so renaming the account never changes links.
  let addressUpdate: { slug: string; slugKey: string; slugName: string } | undefined;
  if (updates.title !== undefined) {
    const current = await getEventAddress(id, ownerId);
    if (!current) {
      return { ok: false, status: 404, error: err("eventNotFound") };
    }
    const key = current.slugKey ?? slugKeyOf(current.slug);
    // Events from before slug_name existed get the current name once.
    const namePart = current.slugName ?? slugNamePart(await getUserDisplayName(ownerId));
    addressUpdate = {
      slug: buildSlug({ namePart, title: updates.title, key }),
      slugKey: key,
      slugName: namePart,
    };
  }

  const updated = await updateEvent(id, ownerId, {
    ...updates,
    ...(addressUpdate ?? {}),
    ...(themeUpdate ? { theme: themeUpdate } : {}),
    ...(languageUpdate ? { language: languageUpdate } : {}),
    ...(schedule ?? {}),
    ...(passwordUpdate !== undefined ? { accessPassword: passwordUpdate } : {}),
    ...(capacityUpdate !== undefined ? { maxGuests: capacityUpdate } : {}),
    ...(checkboxesUpdate !== undefined ? { guestCheckboxes: checkboxesUpdate } : {}),
    ...(styleUpdate !== undefined ? { style: styleUpdate } : {}),
    ...(clearLogo ? { logoUrl: null, logoRightsConfirmedAt: null } : {}),
  });

  if (!updated) {
    return { ok: false, status: 404, error: err("eventNotFound") };
  }
  if (clearLogo) await destroyLogoQuietly(ownerId, id);

  return { ok: true, data: updated };
}

export async function deleteEventForOwner(
  id: string,
  ownerId: string,
): Promise<EventServiceResult<{ ok: true }>> {
  const deleted = await deleteEvent(id, ownerId);
  if (!deleted) {
    return { ok: false, status: 404, error: err("eventNotFound") };
  }
  if (deleted.logoUrl) await destroyLogoQuietly(ownerId, id);
  return { ok: true, data: { ok: true } };
}

// The database change already happened; a failed cleanup at Cloudinary is
// only logged (the daily sweep removes what is left).
async function destroyLogoQuietly(ownerId: string, eventId: string): Promise<void> {
  try {
    await destroyLogo(ownerId, eventId);
  } catch (error) {
    console.error(`Destroying the logo of event ${eventId} failed:`, error);
  }
}
