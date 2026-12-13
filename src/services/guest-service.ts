import { err, type ErrorMessage } from "@/i18n/errors";
import { checkGuestCapacity } from "@/lib/guest-capacity";
import { getRecaptchaToken, verifyRecaptchaToken } from "@/lib/recaptcha";
import type { GuestDto } from "@/lib/types";
import {
  normalizeArrivalTime,
  validateCheckedBoxesUpdate,
  validateGuestInput,
  type GuestInput,
} from "@/lib/validation";
import { filterCheckedBoxes } from "@/lib/guest-checkboxes";
import { getEventDateMode } from "@/repositories/date-poll-repository";
import { getEventGuestCheckboxes, getEventOwnerId } from "@/repositories/event-repository";
import {
  createGuest,
  deleteGuest,
  getGuestsByEventId,
  updateGuest,
  updateGuestCheckedBoxes,
  type CapacityGuard,
  type GuestRow,
} from "@/repositories/guest-repository";
import { denyIfOver } from "@/services/event-lifecycle-service";
import { notifyOwnerOfGuestChange } from "@/services/notification-service";

export type GuestServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: ErrorMessage };

export const DATE_NOT_FIXED_ERROR = err("dateNotFixed");

// Seat limit and entry cap, checked while the event row is locked (see
// guest-repository). They apply to the owner too.
function capacityGuard(next: { declined: boolean; additionalGuests: number }): CapacityGuard {
  return (snapshot) => {
    const check = checkGuestCapacity({ ...snapshot, next });
    return check.ok ? null : check.error;
  };
}

// Entries only once the date is fixed - before that guests vote instead.
async function isDateFixed(eventId: string): Promise<boolean> {
  return (await getEventDateMode(eventId)) === "fixed";
}

// Postgres TIME comes back as HH:mm:ss; null stays null.
function optionalTime(value: string | null): string | null {
  return value ? normalizeArrivalTime(String(value)) : null;
}

function toGuestDto(row: GuestRow): GuestDto {
  return {
    id: row.id,
    name: row.name,
    additionalGuests: row.additionalGuests,
    additionalGuestNames: row.additionalGuestNames,
    arrivalTime: optionalTime(row.arrivalTime),
    arrivalEndTime: optionalTime(row.arrivalEndTime),
    departureTime: optionalTime(row.departureTime),
    departureEndTime: optionalTime(row.departureEndTime),
    bringingSomething: row.bringingSomething,
    bringingDescription: row.bringingDescription,
    hasMessage: row.hasMessage,
    message: row.message,
    declined: row.declined,
    checkedBoxes: row.checkedBoxes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

// Only ticks of checkboxes the event still has count: the owner may have
// removed one while a guest had the form open.
async function withEventCheckboxes(eventId: string, input: GuestInput): Promise<GuestInput> {
  const boxes = await getEventGuestCheckboxes(eventId);
  return { ...input, checkedBoxes: filterCheckedBoxes(input.checkedBoxes, boxes) };
}

export async function listGuestsForEvent(eventId: string): Promise<GuestDto[]> {
  const rows = await getGuestsByEventId(eventId);
  return rows.map(toGuestDto);
}

export async function createGuestForEvent(
  eventId: string,
  body: unknown,
  requesterId?: string,
): Promise<GuestServiceResult<GuestDto>> {
  const ownerId = await getEventOwnerId(eventId);
  if (ownerId === undefined) {
    return { ok: false, status: 404, error: err("eventNotFound") };
  }
  const over = await denyIfOver(eventId);
  if (over) return over;
  if (!(await isDateFixed(eventId))) {
    return { ok: false, status: 409, error: DATE_NOT_FIXED_ERROR };
  }

  // The event owner manages their own guest list while signed in, so the
  // bot check (aimed at the public RSVP form) doesn't apply to them.
  const isOwnerRequest = requesterId !== undefined && requesterId === ownerId;
  if (!isOwnerRequest) {
    const recaptcha = await verifyRecaptchaToken(getRecaptchaToken(body));
    if (!recaptcha.ok) {
      return { ok: false, status: recaptcha.status, error: recaptcha.error };
    }
  }

  const validation = validateGuestInput(body);
  if (!validation.ok) {
    return { ok: false, status: 400, error: validation.error };
  }

  const input = await withEventCheckboxes(eventId, validation.data);
  const result = await createGuest(eventId, input, capacityGuard(input));
  if (!result.ok) {
    return result.reason === "refused"
      ? { ok: false, status: 409, error: result.error }
      : { ok: false, status: 404, error: err("eventNotFound") };
  }
  const created = result.row;

  if (!isOwnerRequest) {
    await notifyOwnerOfGuestChange(eventId, created.declined ? "declined" : "created", created.name);
  }

  return { ok: true, data: toGuestDto(created) };
}

export async function updateGuestForEvent(
  eventId: string,
  guestId: string,
  body: unknown,
  requesterId?: string,
): Promise<GuestServiceResult<GuestDto>> {
  const ownerId = await getEventOwnerId(eventId);
  const isOwnerRequest = requesterId !== undefined && requesterId === ownerId;
  const over = await denyIfOver(eventId);
  if (over) return over;
  if (!(await isDateFixed(eventId))) {
    return { ok: false, status: 409, error: DATE_NOT_FIXED_ERROR };
  }
  if (!isOwnerRequest) {
    const recaptcha = await verifyRecaptchaToken(getRecaptchaToken(body));
    if (!recaptcha.ok) {
      return { ok: false, status: recaptcha.status, error: recaptcha.error };
    }
  }

  const validation = validateGuestInput(body);
  if (!validation.ok) {
    return { ok: false, status: 400, error: validation.error };
  }

  const input = await withEventCheckboxes(eventId, validation.data);
  // No "checkedBoxes" at all (an old open page, an app that doesn't know the
  // field): the stored ticks stay; an empty list still clears them.
  const keepCheckedBoxes = !(typeof body === "object" && body !== null && "checkedBoxes" in body);
  const result = await updateGuest(eventId, guestId, input, capacityGuard(input), { keepCheckedBoxes });
  if (!result.ok) {
    return result.reason === "refused"
      ? { ok: false, status: 409, error: result.error }
      : { ok: false, status: 404, error: err("guestNotFound") };
  }
  const updated = result.row;

  if (!isOwnerRequest) {
    await notifyOwnerOfGuestChange(eventId, updated.declined ? "declined" : "updated", updated.name);
  }

  return { ok: true, data: toGuestDto(updated) };
}

// The owner ticks guest checkboxes (e.g. "Bereits bezahlt") straight in the
// info dialog. Guests change their ticks through the edit form instead.
export async function updateGuestCheckedBoxesForEvent(
  eventId: string,
  guestId: string,
  body: unknown,
  requesterId?: string,
): Promise<GuestServiceResult<GuestDto>> {
  const ownerId = await getEventOwnerId(eventId);
  if (ownerId === undefined) {
    return { ok: false, status: 404, error: err("eventNotFound") };
  }
  if (requesterId === undefined || requesterId !== ownerId) {
    return { ok: false, status: 403, error: err("ownerOnly") };
  }
  const over = await denyIfOver(eventId);
  if (over) return over;

  const validation = validateCheckedBoxesUpdate(body);
  if (!validation.ok) {
    return { ok: false, status: 400, error: validation.error };
  }

  const boxes = await getEventGuestCheckboxes(eventId);
  const updated = await updateGuestCheckedBoxes(eventId, guestId, filterCheckedBoxes(validation.value, boxes));
  if (!updated) {
    return { ok: false, status: 404, error: err("guestNotFound") };
  }
  return { ok: true, data: toGuestDto(updated) };
}

export async function deleteGuestForEvent(
  eventId: string,
  guestId: string,
  body: unknown,
  requesterId?: string,
): Promise<GuestServiceResult<{ ok: true }>> {
  const ownerId = await getEventOwnerId(eventId);
  const isOwnerRequest = requesterId !== undefined && requesterId === ownerId;
  const over = await denyIfOver(eventId);
  if (over) return over;

  if (!isOwnerRequest) {
    const recaptcha = await verifyRecaptchaToken(getRecaptchaToken(body));
    if (!recaptcha.ok) {
      return { ok: false, status: recaptcha.status, error: recaptcha.error };
    }
  }

  const deleted = await deleteGuest(eventId, guestId);
  if (!deleted) {
    return { ok: false, status: 404, error: err("guestNotFound") };
  }

  if (!isOwnerRequest) {
    await notifyOwnerOfGuestChange(eventId, "deleted", deleted.name);
  }

  return { ok: true, data: { ok: true } };
}
