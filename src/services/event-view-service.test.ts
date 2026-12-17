import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/repositories/event-repository", () => ({ getEventByAddress: vi.fn() }));
vi.mock("@/repositories/date-poll-repository", () => ({ getPollOptions: vi.fn(), getPollVotes: vi.fn() }));
vi.mock("@/services/event-access-service", () => ({ getViewerAccess: vi.fn() }));
vi.mock("@/services/event-lifecycle-service", () => ({ getEventLifecycle: vi.fn() }));
vi.mock("@/services/entitlement-service", () => ({ getUserEntitlements: vi.fn() }));
vi.mock("@/services/guest-service", () => ({ listGuestsForEvent: vi.fn() }));

const { getEventView } = await import("./event-view-service");
const { getEventByAddress } = await import("@/repositories/event-repository");
const { getViewerAccess } = await import("@/services/event-access-service");
const { getEventLifecycle } = await import("@/services/event-lifecycle-service");
const { getUserEntitlements } = await import("@/services/entitlement-service");
const { listGuestsForEvent } = await import("@/services/guest-service");

const event = {
  id: "event-1",
  slug: "sommerfest-abc123",
  ownerId: "owner-1",
  accessPassword: "Sommer",
  language: "de",
  theme: "weiss",
  plan: "free",
  dateMode: "fixed",
  title: "Sommerfest",
  kicker: null,
  greeting: null,
  dateLabel: "",
  timeLabel: "",
  locationLabel: "Garten",
  defaultArrivalTime: "18:00",
  eventDate: "2027-07-10",
  eventEndDate: null,
  eventStartTime: "18:00:00",
  eventEndTime: null,
  contactName: "Olga",
  contactPhone: null,
  contactEmail: null,
  maxGuests: null,
  guestCheckboxes: [{ id: "11111111-1111-4111-8111-111111111111", label: "Bereits bezahlt" }],
  badgeHidden: false,
  style: { bodyFont: "caveat", accentColor: "#c2185b" },
  createdAt: new Date("2026-12-01T10:00:00Z"),
};

const lifecycle = (stage: "active" | "over" | "expired") => ({
  stichtag: "2027-07-10",
  stage,
  deletionDate: "2027-10-10",
});

function viewer({ isOwner = false, hasAccess = true } = {}) {
  vi.mocked(getViewerAccess).mockResolvedValue({
    userId: isOwner ? "owner-1" : undefined,
    isOwner,
    hasAccess,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getEventByAddress).mockResolvedValue(event as never);
  vi.mocked(getEventLifecycle).mockResolvedValue(lifecycle("active"));
  vi.mocked(getUserEntitlements).mockResolvedValue({ unlockedThemes: [], eventCredits: 0 } as never);
  vi.mocked(listGuestsForEvent).mockResolvedValue([]);
});

describe("getEventView", () => {
  it("reports unknown and renamed events", async () => {
    vi.mocked(getEventByAddress).mockResolvedValueOnce(undefined);
    expect(await getEventView("nope")).toEqual({ status: "notFound" });

    expect(await getEventView("sommerfest-old")).toEqual({ status: "moved", slug: "sommerfest-abc123" });
  });

  it("hides an expired event from everyone but the owner", async () => {
    vi.mocked(getEventLifecycle).mockResolvedValue(lifecycle("expired"));
    viewer({ hasAccess: false });
    expect(await getEventView(event.slug)).toEqual({ status: "expired", locale: "de" });

    viewer({ isOwner: true });
    expect(await getEventView(event.slug)).toMatchObject({ status: "ok", readOnly: true });
  });

  it("shows only the title of a locked event", async () => {
    viewer({ hasAccess: false });
    expect(await getEventView(event.slug)).toEqual({
      status: "locked",
      locale: "de",
      eventId: "event-1",
      title: "Sommerfest",
    });
  });

  it("gives guests the event's guest checkboxes", async () => {
    viewer();
    expect(await getEventView(event.slug)).toMatchObject({
      status: "ok",
      guestCheckboxes: [{ id: "11111111-1111-4111-8111-111111111111", label: "Bereits bezahlt" }],
    });
  });

  it("gives a guest the event without any owner-only data", async () => {
    viewer();
    const view = await getEventView(event.slug);
    expect(view).toMatchObject({
      status: "ok",
      eventId: "event-1",
      isOwner: false,
      readOnly: false,
      accessPassword: null,
      unlock: null,
      dateSettings: null,
      announcement: null,
      unlockedThemes: [],
      canRemoveBadge: false,
      overNotice: null,
      guests: [],
    });
    expect(JSON.stringify(view)).not.toContain("Sommer\"");
    expect(getUserEntitlements).not.toHaveBeenCalled();
  });

  it("gives the owner the password and the editing context", async () => {
    viewer({ isOwner: true });
    const view = await getEventView(event.slug);
    expect(view).toMatchObject({
      status: "ok",
      isOwner: true,
      accessPassword: "Sommer",
      unlock: { eventCredits: 0 },
      canRemoveBadge: true,
      announcement: { title: "Sommerfest", password: "Sommer", url: expect.stringContaining("/event/sommerfest-abc123") },
      dateSettings: { mode: "fixed", date: "2027-07-10" },
    });
  });

  it("tells guests and the owner different things once the event is over", async () => {
    vi.mocked(getEventLifecycle).mockResolvedValue(lifecycle("over"));
    viewer();
    expect(await getEventView(event.slug)).toMatchObject({
      readOnly: true,
      overNotice: { isOwner: false, dateLabel: expect.any(String) },
    });
    viewer({ isOwner: true });
    expect(await getEventView(event.slug)).toMatchObject({
      readOnly: true,
      dateSettings: null,
      canRemoveBadge: false,
      overNotice: { isOwner: true, deletionDateLabel: expect.any(String) },
    });
  });

  it("leaves the guest list to the client when it can't be loaded", async () => {
    viewer();
    vi.mocked(listGuestsForEvent).mockRejectedValueOnce(new Error("db down"));
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    expect(await getEventView(event.slug)).toMatchObject({ status: "ok", guests: undefined });
  });

  it("gives a paid event its fonts and colors", async () => {
    viewer();
    vi.mocked(getEventByAddress).mockResolvedValue({ ...event, plan: "paid" } as never);
    expect(await getEventView(event.slug)).toMatchObject({
      status: "ok",
      style: { bodyFont: "caveat", accentColor: "#c2185b" },
    });
  });

  it("ignores a stored style once the event is free again (refund)", async () => {
    viewer();
    expect(await getEventView(event.slug)).toMatchObject({ status: "ok", style: {} });
  });

  const LOGO = "https://res.cloudinary.com/x/image/upload/v1/upload/u/e.webp";

  it("shows a paid event's own logo", async () => {
    viewer();
    vi.mocked(getEventByAddress).mockResolvedValue({ ...event, plan: "paid", logoUrl: LOGO } as never);
    const view = await getEventView(event.slug);
    expect(view).toMatchObject({ status: "ok", logoUrl: LOGO });
    expect(view.status === "ok" && view.config.assets.logo).toBe(LOGO);
  });

  it("falls back to the design logo once the event is free again (refund)", async () => {
    viewer();
    vi.mocked(getEventByAddress).mockResolvedValue({ ...event, logoUrl: LOGO } as never);
    const view = await getEventView(event.slug);
    expect(view).toMatchObject({ status: "ok", logoUrl: null });
    expect(view.status === "ok" && view.config.assets.logo).not.toBe(LOGO);
  });

  it("allows the logo upload for the owner only", async () => {
    vi.mocked(getEventByAddress).mockResolvedValue({ ...event, plan: "paid", logoUrl: LOGO } as never);
    viewer();
    expect(await getEventView(event.slug)).toMatchObject({ logoUrl: LOGO, logoUploadAllowed: false });
    viewer({ isOwner: true });
    expect(await getEventView(event.slug)).toMatchObject({ logoUploadAllowed: true });
  });

  it("has no custom logo for a free event", async () => {
    viewer();
    expect(await getEventView(event.slug)).toMatchObject({ logoUrl: null });
  });
});
