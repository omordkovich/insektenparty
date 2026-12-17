import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LifecycleMailRow } from "@/lib/lifecycle-mails";

type Row = LifecycleMailRow & { id: string; ownerId: string | null; title: string; slug: string };

let rows: Row[] = [];
// Accounts the feedback mail is due for (see getUsersDueForFeedbackRequest).
let dueAccounts: string[] = [];

vi.mock("@/repositories/event-repository", () => ({
  getAllLifecycleRows: vi.fn(async () => rows),
  deleteEventById: vi.fn(async (id: string) => {
    rows = rows.filter((r) => r.id !== id);
  }),
  markMailSent: vi.fn(async (id: string, kind: string) => {
    const row = rows.find((r) => r.id === id);
    if (!row) return;
    if (kind === "deletion_notice") row.deletionNoticeSentAt = new Date();
    else row.dateReminderSentAt = new Date();
  }),
}));
vi.mock("@/lib/cloudinary-logo", () => ({
  isCloudinaryConfigured: vi.fn(() => true),
  destroyLogo: vi.fn(async () => undefined),
}));
vi.mock("@/services/event-logo-service", () => ({
  sweepOrphanLogos: vi.fn(async () => 0),
}));
vi.mock("@/repositories/user-repository", () => ({
  getUsersDueForFeedbackRequest: vi.fn(async () => dueAccounts),
  markFeedbackRequestSent: vi.fn(async (id: string) => {
    dueAccounts = dueAccounts.filter((account) => account !== id);
  }),
}));
vi.mock("@/repositories/review-repository", () => ({
  deletePendingReviewsCreatedBefore: vi.fn(async () => 0),
}));
vi.mock("@/repositories/help-usage-repository", () => ({
  deleteHelpUsageBefore: vi.fn(async () => {}),
}));
vi.mock("@/repositories/entitlement-repository", () => ({
  deleteExpiredUsedFreeEvents: vi.fn(async () => {}),
}));
vi.mock("@/services/checkout-service", () => ({
  sendMissingConfirmations: vi.fn(async () => 0),
  sendNoEffectReminder: vi.fn(async () => 0),
}));
vi.mock("@/services/notification-service", () => ({
  sendLifecycleMail: vi.fn(async () => true),
  sendFeedbackRequestMail: vi.fn(async () => true),
}));

const { runLifecycleJob } = await import("@/services/lifecycle-job-service");
const repo = await import("@/repositories/event-repository");
const { destroyLogo, isCloudinaryConfigured } = await import("@/lib/cloudinary-logo");
const { sweepOrphanLogos } = await import("@/services/event-logo-service");
const users = await import("@/repositories/user-repository");
const { deleteHelpUsageBefore } = await import("@/repositories/help-usage-repository");
const { deleteExpiredUsedFreeEvents } = await import("@/repositories/entitlement-repository");
const { sendMissingConfirmations, sendNoEffectReminder } = await import("@/services/checkout-service");
const { sendFeedbackRequestMail, sendLifecycleMail } = await import("@/services/notification-service");

function row(id: string, overrides: Partial<Row> = {}): Row {
  return {
    id,
    ownerId: `owner-${id}`,
    title: `Event ${id}`,
    slug: `event-${id}`,
    dateMode: "fixed",
    eventDate: "2026-12-01",
    eventEndDate: null,
    createdOn: "2026-01-01",
    latestPollDate: null,
    pollStartedOn: null,
    deletionNoticeSentAt: null,
    dateReminderSentAt: null,
    ...overrides,
  };
}

describe("runLifecycleJob", () => {
  beforeEach(() => {
    rows = [];
    vi.mocked(repo.deleteEventById).mockClear();
    vi.mocked(repo.markMailSent).mockClear();
    vi.mocked(destroyLogo).mockReset();
    vi.mocked(destroyLogo).mockResolvedValue(undefined);
    vi.mocked(isCloudinaryConfigured).mockReturnValue(true);
    vi.mocked(sweepOrphanLogos).mockReset();
    vi.mocked(sweepOrphanLogos).mockResolvedValue(0);
    vi.mocked(sendLifecycleMail).mockReset();
    vi.mocked(sendLifecycleMail).mockResolvedValue(true);
    vi.mocked(sendFeedbackRequestMail).mockReset();
    vi.mocked(sendFeedbackRequestMail).mockResolvedValue(true);
    vi.mocked(users.markFeedbackRequestSent).mockClear();
    vi.spyOn(console, "error").mockImplementation(() => {}).mockClear();
  });

  it("deletes help-chat counters of earlier days", async () => {
    await runLifecycleJob("2026-12-01");
    expect(deleteHelpUsageBefore).toHaveBeenCalledWith("2026-12-01");
  });

  it("keeps going when deleting help-chat counters fails", async () => {
    vi.mocked(deleteHelpUsageBefore).mockRejectedValueOnce(new Error("db"));
    await expect(runLifecycleJob("2026-12-01")).resolves.toEqual({ mailed: 0, deleted: 0, logosSwept: 0 });
  });

  it("forgets the free event of deleted accounts after a year", async () => {
    vi.mocked(deleteExpiredUsedFreeEvents).mockClear();
    await runLifecycleJob("2026-12-01");
    expect(deleteExpiredUsedFreeEvents).toHaveBeenCalledTimes(1);
  });

  it("keeps going when forgetting used free events fails", async () => {
    vi.mocked(deleteExpiredUsedFreeEvents).mockRejectedValueOnce(new Error("db"));
    await expect(runLifecycleJob("2026-12-01")).resolves.toEqual({ mailed: 0, deleted: 0, logosSwept: 0 });
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("free event"), expect.any(Error));
  });

  it("deletes an event whose Stichtag is 100 days past", async () => {
    rows = [row("a", { eventDate: "2026-01-01" })];
    const result = await runLifecycleJob("2026-04-11");
    expect(result).toEqual({ mailed: 0, deleted: 1, logosSwept: 0 });
    expect(repo.deleteEventById).toHaveBeenCalledWith("a");
    expect(sendLifecycleMail).not.toHaveBeenCalled();
  });

  it("keeps an event 89 days past its Stichtag and deletes it on day 90", async () => {
    rows = [row("a", { eventDate: "2026-01-01", deletionNoticeSentAt: new Date() })];
    expect(await runLifecycleJob("2026-03-31")).toEqual({ mailed: 0, deleted: 0, logosSwept: 0 });
    expect(await runLifecycleJob("2026-04-01")).toEqual({ mailed: 0, deleted: 1, logosSwept: 0 });
  });

  it("does not mail an event it deletes", async () => {
    rows = [row("a", { eventDate: "2026-01-01" })];
    await runLifecycleJob("2026-04-11");
    expect(sendLifecycleMail).not.toHaveBeenCalled();
  });

  it("sends a due mail and marks it", async () => {
    // Stichtag 2026-12-01: deletion notice window opens 2027-02-22.
    rows = [row("a")];
    const result = await runLifecycleJob("2027-02-22");
    expect(result).toEqual({ mailed: 1, deleted: 0, logosSwept: 0 });
    expect(sendLifecycleMail).toHaveBeenCalledWith(
      "deletion_notice",
      expect.objectContaining({ ownerId: "owner-a", title: "Event a", slug: "event-a" }),
      "2027-03-01",
    );
    expect(repo.markMailSent).toHaveBeenCalledWith("a", "deletion_notice");
  });

  it("passes the Stichtag to the date reminder", async () => {
    rows = [row("a", { dateMode: "unknown", eventDate: null, createdOn: "2026-01-01" })];
    await runLifecycleJob("2026-06-01");
    expect(sendLifecycleMail).toHaveBeenCalledWith("date_reminder", expect.anything(), "2026-07-01");
    expect(repo.markMailSent).toHaveBeenCalledWith("a", "date_reminder");
  });

  it("passes the latest proposal date to the poll reminder", async () => {
    rows = [row("a", { dateMode: "poll", eventDate: null, latestPollDate: "2026-03-10", createdOn: "2026-02-01", pollStartedOn: "2026-02-01" })];
    await runLifecycleJob("2026-03-07");
    expect(sendLifecycleMail).toHaveBeenCalledWith("poll_reminder", expect.anything(), "2026-03-10");
    expect(repo.markMailSent).toHaveBeenCalledWith("a", "poll_reminder");
  });

  it("sends each mail only once across two runs", async () => {
    rows = [row("a"), row("b", { dateMode: "unknown", eventDate: null, createdOn: "2026-12-01" })];
    // Day when a's notice is due and b (Stichtag 2027-06-01) is not yet.
    const first = await runLifecycleJob("2027-02-22");
    const second = await runLifecycleJob("2027-02-22");
    expect(first).toEqual({ mailed: 1, deleted: 0, logosSwept: 0 });
    expect(second).toEqual({ mailed: 0, deleted: 0, logosSwept: 0 });
    expect(sendLifecycleMail).toHaveBeenCalledTimes(1);
  });

  it("does not mark a mail when sending fails and retries next run", async () => {
    rows = [row("a")];
    vi.mocked(sendLifecycleMail).mockRejectedValueOnce(new Error("smtp down"));
    expect(await runLifecycleJob("2027-02-22")).toEqual({ mailed: 0, deleted: 0, logosSwept: 0 });
    expect(repo.markMailSent).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
    expect(await runLifecycleJob("2027-02-23")).toEqual({ mailed: 1, deleted: 0, logosSwept: 0 });
    expect(repo.markMailSent).toHaveBeenCalledWith("a", "deletion_notice");
  });

  it("keeps going after a failing mail", async () => {
    rows = [row("a"), row("b")];
    vi.mocked(sendLifecycleMail).mockRejectedValueOnce(new Error("smtp down"));
    const result = await runLifecycleJob("2027-02-22");
    expect(result).toEqual({ mailed: 1, deleted: 0, logosSwept: 0 });
    expect(repo.markMailSent).toHaveBeenCalledTimes(1);
    expect(repo.markMailSent).toHaveBeenCalledWith("b", "deletion_notice");
  });

  it("does not mark or count a mail that could not be delivered (no address)", async () => {
    rows = [row("a")];
    vi.mocked(sendLifecycleMail).mockResolvedValue(false);
    expect(await runLifecycleJob("2027-02-22")).toEqual({ mailed: 0, deleted: 0, logosSwept: 0 });
    expect(repo.markMailSent).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  });

  it("keeps deleting after a failing deletion", async () => {
    rows = [row("a", { eventDate: "2026-01-01" }), row("b", { eventDate: "2026-01-01" })];
    vi.mocked(repo.deleteEventById).mockRejectedValueOnce(new Error("db down"));
    expect(await runLifecycleJob("2026-04-11")).toEqual({ mailed: 0, deleted: 1, logosSwept: 0 });
    expect(console.error).toHaveBeenCalled();
  });
});

describe("runLifecycleJob - feedback mail", () => {
  beforeEach(() => {
    rows = [];
    dueAccounts = [];
    vi.mocked(sendFeedbackRequestMail).mockReset();
    vi.mocked(sendFeedbackRequestMail).mockResolvedValue(true);
    vi.mocked(users.getUsersDueForFeedbackRequest).mockClear();
    vi.mocked(users.markFeedbackRequestSent).mockClear();
    vi.spyOn(console, "error").mockImplementation(() => {}).mockClear();
  });

  it("asks for accounts registered before today", async () => {
    await runLifecycleJob("2026-12-02");
    expect(users.getUsersDueForFeedbackRequest).toHaveBeenCalledWith("2026-12-02");
  });

  it("mails every due account once and marks it", async () => {
    dueAccounts = ["u1", "u2"];
    expect(await runLifecycleJob("2026-12-02")).toEqual({ mailed: 2, deleted: 0, logosSwept: 0 });
    expect(sendFeedbackRequestMail).toHaveBeenCalledWith("u1", "2026-12-02");
    expect(users.markFeedbackRequestSent).toHaveBeenCalledWith("u1");
    expect(users.markFeedbackRequestSent).toHaveBeenCalledWith("u2");
    expect(await runLifecycleJob("2026-12-02")).toEqual({ mailed: 0, deleted: 0, logosSwept: 0 });
    expect(sendFeedbackRequestMail).toHaveBeenCalledTimes(2);
  });

  it("does not mark it when nothing was sent", async () => {
    vi.mocked(sendFeedbackRequestMail).mockResolvedValue(false);
    dueAccounts = ["u1"];
    expect(await runLifecycleJob("2026-12-02")).toEqual({ mailed: 0, deleted: 0, logosSwept: 0 });
    expect(users.markFeedbackRequestSent).not.toHaveBeenCalled();
  });

  it("keeps going after an error on one account", async () => {
    vi.mocked(sendFeedbackRequestMail).mockRejectedValueOnce(new Error("smtp"));
    dueAccounts = ["u1", "u2"];
    expect(await runLifecycleJob("2026-12-02")).toEqual({ mailed: 1, deleted: 0, logosSwept: 0 });
    expect(users.markFeedbackRequestSent).toHaveBeenCalledWith("u2");
    expect(users.markFeedbackRequestSent).not.toHaveBeenCalledWith("u1");
    expect(console.error).toHaveBeenCalled();
  });

  it("keeps running when loading the due accounts fails", async () => {
    vi.mocked(users.getUsersDueForFeedbackRequest).mockRejectedValueOnce(new Error("db"));
    await expect(runLifecycleJob("2026-12-02")).resolves.toEqual({ mailed: 0, deleted: 0, logosSwept: 0 });
    expect(console.error).toHaveBeenCalled();
  });

  it("no longer mails the host after an event", async () => {
    rows = [row("a")];
    await runLifecycleJob("2026-12-02");
    expect(sendFeedbackRequestMail).not.toHaveBeenCalled();
  });
});

describe("runLifecycleJob - unreviewed feedback", () => {
  it("deletes reviews still pending 30 days after they came in", async () => {
    rows = [];
    const reviews = await import("@/repositories/review-repository");
    vi.mocked(reviews.deletePendingReviewsCreatedBefore).mockClear();
    await runLifecycleJob("2026-12-31");
    expect(reviews.deletePendingReviewsCreatedBefore).toHaveBeenCalledWith("2026-12-01");
  });

  it("keeps running when the cleanup fails", async () => {
    rows = [];
    const reviews = await import("@/repositories/review-repository");
    vi.mocked(reviews.deletePendingReviewsCreatedBefore).mockRejectedValueOnce(new Error("db"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(runLifecycleJob("2026-12-31")).resolves.toEqual({ mailed: 0, deleted: 0, logosSwept: 0 });
  });
});

describe("runLifecycleJob - order confirmations", () => {
  beforeEach(() => {
    rows = [];
    dueAccounts = [];
    vi.mocked(sendMissingConfirmations).mockReset();
    vi.mocked(sendMissingConfirmations).mockResolvedValue(0);
    vi.spyOn(console, "error").mockImplementation(() => {}).mockClear();
  });

  it("sends the missing confirmations once and adds them to mailed", async () => {
    vi.mocked(sendMissingConfirmations).mockResolvedValue(2);
    expect(await runLifecycleJob("2026-12-02")).toEqual({ mailed: 2, deleted: 0, logosSwept: 0 });
    expect(sendMissingConfirmations).toHaveBeenCalledTimes(1);
    expect(sendMissingConfirmations).toHaveBeenCalledWith(expect.any(Date));
  });

  it("keeps running when the whole step fails", async () => {
    vi.mocked(sendMissingConfirmations).mockRejectedValue(new Error("db"));
    dueAccounts = ["u1"];
    expect(await runLifecycleJob("2026-12-02")).toEqual({ mailed: 1, deleted: 0, logosSwept: 0 });
    expect(console.error).toHaveBeenCalled();
  });
});

describe("runLifecycleJob - purchases to refund", () => {
  beforeEach(() => {
    rows = [];
    dueAccounts = [];
    vi.mocked(sendMissingConfirmations).mockReset();
    vi.mocked(sendMissingConfirmations).mockResolvedValue(0);
    vi.mocked(sendNoEffectReminder).mockReset();
    vi.mocked(sendNoEffectReminder).mockResolvedValue(0);
    vi.spyOn(console, "error").mockImplementation(() => {}).mockClear();
  });

  it("reminds the owner once per run, without counting it as mailed", async () => {
    vi.mocked(sendNoEffectReminder).mockResolvedValue(2);
    expect(await runLifecycleJob("2026-12-02")).toEqual({ mailed: 0, deleted: 0, logosSwept: 0 });
    expect(sendNoEffectReminder).toHaveBeenCalledTimes(1);
    expect(await runLifecycleJob("2026-12-03")).toEqual({ mailed: 0, deleted: 0, logosSwept: 0 });
    expect(sendNoEffectReminder).toHaveBeenCalledTimes(2);
  });

  it("keeps running when the reminder fails", async () => {
    vi.mocked(sendNoEffectReminder).mockRejectedValue(new Error("smtp"));
    vi.mocked(sendMissingConfirmations).mockResolvedValue(1);
    expect(await runLifecycleJob("2026-12-02")).toEqual({ mailed: 1, deleted: 0, logosSwept: 0 });
    expect(console.error).toHaveBeenCalled();
    expect(deleteHelpUsageBefore).toHaveBeenCalledWith("2026-12-02");
  });
});

describe("runLifecycleJob - own logos", () => {
  beforeEach(() => {
    rows = [];
    dueAccounts = [];
    vi.mocked(sendMissingConfirmations).mockReset();
    vi.mocked(sendMissingConfirmations).mockResolvedValue(0);
    vi.mocked(sendNoEffectReminder).mockReset();
    vi.mocked(sendNoEffectReminder).mockResolvedValue(0);
    vi.mocked(destroyLogo).mockReset();
    vi.mocked(destroyLogo).mockResolvedValue(undefined);
    vi.mocked(isCloudinaryConfigured).mockReturnValue(true);
    vi.mocked(sweepOrphanLogos).mockReset();
    vi.mocked(sweepOrphanLogos).mockResolvedValue(0);
    vi.spyOn(console, "error").mockImplementation(() => {}).mockClear();
  });

  it("destroys the logo image of an event it deletes", async () => {
    rows = [row("a", { eventDate: "2026-01-01" })];
    await runLifecycleJob("2026-04-11");
    expect(destroyLogo).toHaveBeenCalledWith("owner-a", "a");
  });

  it("does not call destroyLogo without Cloudinary config, but still deletes the event", async () => {
    vi.mocked(isCloudinaryConfigured).mockReturnValue(false);
    rows = [row("a", { eventDate: "2026-01-01" })];
    expect((await runLifecycleJob("2026-04-11")).deleted).toBe(1);
    expect(destroyLogo).not.toHaveBeenCalled();
  });

  it("does not destroy anything for an event that is kept, or has no owner", async () => {
    rows = [row("a", { eventDate: "2026-04-10" }), row("b", { eventDate: "2026-01-01", ownerId: null })];
    await runLifecycleJob("2026-04-11");
    expect(destroyLogo).not.toHaveBeenCalled();
  });

  it("still counts the deletion when destroying the image rejects", async () => {
    rows = [row("a", { eventDate: "2026-01-01" })];
    vi.mocked(destroyLogo).mockRejectedValueOnce(new Error("cloudinary"));
    expect((await runLifecycleJob("2026-04-11")).deleted).toBe(1);
  });

  it("returns the number of swept orphan images", async () => {
    vi.mocked(sweepOrphanLogos).mockResolvedValue(3);
    expect(await runLifecycleJob("2026-12-01")).toEqual({ mailed: 0, deleted: 0, logosSwept: 3 });
  });

  it("skips the sweep without Cloudinary", async () => {
    vi.mocked(isCloudinaryConfigured).mockReturnValue(false);
    expect(await runLifecycleJob("2026-12-01")).toEqual({ mailed: 0, deleted: 0, logosSwept: 0 });
    expect(sweepOrphanLogos).not.toHaveBeenCalled();
  });

  it("keeps going when the sweep fails", async () => {
    vi.mocked(sweepOrphanLogos).mockRejectedValue(new Error("cloudinary"));
    expect(await runLifecycleJob("2026-12-01")).toEqual({ mailed: 0, deleted: 0, logosSwept: 0 });
    expect(console.error).toHaveBeenCalled();
  });
});
