import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { err } from "@/i18n/errors";

vi.mock("@/repositories/event-repository", () => ({
  getEventOwnerId: vi.fn(async () => "owner-1"),
  getEventGuestCheckboxes: vi.fn(async () => []),
}));
vi.mock("@/repositories/date-poll-repository", () => ({ getEventDateMode: vi.fn(async () => "poll") }));
vi.mock("@/lib/recaptcha", () => ({
  getRecaptchaToken: vi.fn(() => "token"),
  verifyRecaptchaToken: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/repositories/guest-repository", () => ({
  createGuest: vi.fn(),
  updateGuest: vi.fn(),
  updateGuestCheckedBoxes: vi.fn(),
  deleteGuest: vi.fn(),
  getGuestsByEventId: vi.fn(),
}));
vi.mock("@/services/notification-service", () => ({ notifyOwnerOfGuestChange: vi.fn() }));
vi.mock("@/services/event-lifecycle-service", () => ({
  EVENT_OVER_ERROR: { key: "eventOver" },
  denyIfOver: vi.fn(async () => null),
}));

const { createGuestForEvent, deleteGuestForEvent, updateGuestCheckedBoxesForEvent, updateGuestForEvent } =
  await import("@/services/guest-service");
const { createGuest, updateGuest, updateGuestCheckedBoxes, deleteGuest } = await import(
  "@/repositories/guest-repository"
);
const { notifyOwnerOfGuestChange } = await import("@/services/notification-service");
const { denyIfOver } = await import("@/services/event-lifecycle-service");
const { getEventDateMode } = await import("@/repositories/date-poll-repository");
const { getEventGuestCheckboxes } = await import("@/repositories/event-repository");

describe("guest list while the date is open", () => {
  it("refuses new and changed entries", async () => {
    expect(await createGuestForEvent("event-1", {}, "owner-1")).toEqual({
      ok: false,
      status: 409,
      error: err("dateNotFixed"),
    });
    expect(await updateGuestForEvent("event-1", "guest-1", {}, "owner-1")).toMatchObject({ ok: false, status: 409 });
    expect(createGuest).not.toHaveBeenCalled();
  });
});

describe("guest list once the event is over", () => {
  beforeEach(() => {
    vi.mocked(getEventDateMode).mockResolvedValue("fixed");
    vi.mocked(denyIfOver).mockResolvedValue({ ok: false, status: 409, error: err("eventOver") });
    vi.mocked(createGuest).mockClear();
    vi.mocked(updateGuest).mockClear();
    vi.mocked(deleteGuest).mockClear();
  });

  afterEach(() => {
    vi.mocked(denyIfOver).mockResolvedValue(null);
  });

  it("refuses new, changed and deleted entries without writing", async () => {
    const over = { ok: false, status: 409, error: err("eventOver") };
    expect(await createGuestForEvent("event-1", {}, "owner-1")).toEqual(over);
    expect(await updateGuestForEvent("event-1", "guest-1", {}, "owner-1")).toEqual(over);
    expect(await deleteGuestForEvent("event-1", "guest-1", {}, "owner-1")).toEqual(over);
    expect(createGuest).not.toHaveBeenCalled();
    expect(updateGuest).not.toHaveBeenCalled();
    expect(deleteGuest).not.toHaveBeenCalled();
  });
});

describe("seat limit", () => {
  const guest = {
    name: "Anna",
    additionalGuests: 2,
    additionalGuestNames: ["Ben", "Cleo"],
    arrivalTime: "15:00",
    bringingSomething: false,
    bringingDescription: null,
    hasMessage: false,
    message: null,
  };
  // The repository asks the guard with the locked state; this stand-in
  // answers like a full event with 10 seats, 9 taken.
  const snapshot = { maxGuests: 10, entryCount: 5, occupied: 9, previous: null };

  beforeEach(() => {
    vi.mocked(getEventDateMode).mockResolvedValue("fixed");
    vi.mocked(createGuest).mockReset();
    vi.mocked(createGuest).mockImplementation(async (_eventId, input, guard) => {
      const refused = guard(snapshot);
      return refused
        ? { ok: false, reason: "refused", error: refused }
        : { ok: true, row: { id: "g1", ...input, createdAt: new Date(), updatedAt: new Date() } as never };
    });
  });

  it("refuses guests when not enough seats are left", async () => {
    expect(await createGuestForEvent("event-1", guest)).toEqual({
      ok: false,
      status: 409,
      error: err("seatsLeft", { free: 1 }),
    });
  });

  it("applies to the owner too", async () => {
    expect(await createGuestForEvent("event-1", guest, "owner-1")).toEqual({
      ok: false,
      status: 409,
      error: err("seatsLeft", { free: 1 }),
    });
  });
});

describe("guest checkboxes", () => {
  const A = "11111111-1111-4111-8111-111111111111";
  const guest = {
    name: "Anna",
    additionalGuests: 0,
    additionalGuestNames: [],
    arrivalTime: "15:00",
    bringingSomething: false,
    bringingDescription: null,
    hasMessage: false,
    message: null,
  };
  const stored = (input: object) =>
    ({ ok: true, row: { id: "g1", ...input, createdAt: new Date(), updatedAt: new Date() } }) as never;

  beforeEach(() => {
    vi.mocked(getEventDateMode).mockResolvedValue("fixed");
    vi.mocked(getEventGuestCheckboxes).mockResolvedValue([{ id: A, label: "Bereits bezahlt" }]);
    vi.mocked(createGuest).mockReset();
    vi.mocked(createGuest).mockImplementation(async (_eventId, input) => stored(input));
    vi.mocked(updateGuest).mockReset();
    vi.mocked(updateGuest).mockImplementation(async (_eventId, _guestId, input) => stored(input));
  });

  it("keeps only ticks of checkboxes the event still has", async () => {
    const created = await createGuestForEvent("event-1", { ...guest, checkedBoxes: [A, "gone"] }, "owner-1");
    expect(vi.mocked(createGuest).mock.calls[0][1].checkedBoxes).toEqual([A]);
    expect(created).toMatchObject({ ok: true, data: { checkedBoxes: [A] } });

    await updateGuestForEvent("event-1", "g1", { ...guest, checkedBoxes: ["gone"] }, "owner-1");
    expect(vi.mocked(updateGuest).mock.calls[0][2].checkedBoxes).toEqual([]);
  });

  it("keeps the stored ticks when an edit does not mention checkboxes", async () => {
    vi.mocked(updateGuest).mockImplementation(async (_eventId, _guestId, input) =>
      stored({ ...input, checkedBoxes: [A] }),
    );
    const updated = await updateGuestForEvent("event-1", "g1", guest, "owner-1");
    expect(vi.mocked(updateGuest).mock.calls[0][4]).toEqual({ keepCheckedBoxes: true });
    expect(updated).toMatchObject({ ok: true, data: { checkedBoxes: [A] } });

    await updateGuestForEvent("event-1", "g1", { ...guest, checkedBoxes: [] }, "owner-1");
    expect(vi.mocked(updateGuest).mock.calls[1][4]).toEqual({ keepCheckedBoxes: false });
  });

  it("works for clients that send no checkboxes", async () => {
    expect(await createGuestForEvent("event-1", guest, "owner-1")).toMatchObject({
      ok: true,
      data: { checkedBoxes: [] },
    });
  });
});

describe("ticking guest checkboxes in the info dialog", () => {
  const A = "11111111-1111-4111-8111-111111111111";
  const B = "22222222-2222-4222-8222-222222222222";
  const row = (checkedBoxes: string[]) =>
    ({ id: "g1", name: "Anna", checkedBoxes, createdAt: new Date(), updatedAt: new Date() }) as never;

  beforeEach(() => {
    vi.mocked(getEventGuestCheckboxes).mockResolvedValue([
      { id: A, label: "Bereits bezahlt" },
      { id: B, label: "Komme mit dem Auto" },
    ]);
    vi.mocked(updateGuestCheckedBoxes).mockReset();
    vi.mocked(updateGuestCheckedBoxes).mockImplementation(async (_eventId, _guestId, ids) => row(ids));
    vi.mocked(notifyOwnerOfGuestChange).mockClear();
  });

  it("saves only the ticks, in the event's order, for the owner", async () => {
    const result = await updateGuestCheckedBoxesForEvent("event-1", "g1", { checkedBoxes: [B, A, "gone"] }, "owner-1");
    expect(vi.mocked(updateGuestCheckedBoxes)).toHaveBeenCalledWith("event-1", "g1", [A, B]);
    expect(result).toMatchObject({ ok: true, data: { id: "g1", checkedBoxes: [A, B] } });
    // The owner's own change: no e-mail to the owner.
    expect(notifyOwnerOfGuestChange).not.toHaveBeenCalled();
  });

  it("refuses everyone but the owner without writing", async () => {
    for (const requester of [undefined, "someone-else"]) {
      expect(await updateGuestCheckedBoxesForEvent("event-1", "g1", { checkedBoxes: [A] }, requester)).toEqual({
        ok: false,
        status: 403,
        error: err("ownerOnly"),
      });
    }
    expect(updateGuestCheckedBoxes).not.toHaveBeenCalled();
  });

  it("refuses an invalid body, a missing guest and an event that is over", async () => {
    expect(await updateGuestCheckedBoxesForEvent("event-1", "g1", {}, "owner-1")).toEqual({
      ok: false,
      status: 400,
      error: err("checkedBoxesInvalid"),
    });

    vi.mocked(updateGuestCheckedBoxes).mockResolvedValueOnce(undefined);
    expect(await updateGuestCheckedBoxesForEvent("event-1", "g9", { checkedBoxes: [] }, "owner-1")).toEqual({
      ok: false,
      status: 404,
      error: err("guestNotFound"),
    });

    vi.mocked(denyIfOver).mockResolvedValueOnce({ ok: false, status: 409, error: err("eventOver") });
    expect(await updateGuestCheckedBoxesForEvent("event-1", "g1", { checkedBoxes: [A] }, "owner-1")).toEqual({
      ok: false,
      status: 409,
      error: err("eventOver"),
    });
    expect(updateGuestCheckedBoxes).toHaveBeenCalledTimes(1);
  });
});
