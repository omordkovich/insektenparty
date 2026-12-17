import { beforeEach, describe, expect, it, vi } from "vitest";
import { err } from "@/i18n/errors";
import { signFeedbackToken } from "@/lib/feedback-token";

vi.mock("@/repositories/event-repository", () => ({
  getEventForLogoReport: vi.fn(),
  clearEventLogoIf: vi.fn(async () => true),
}));
vi.mock("@/repositories/logo-report-repository", () => ({
  insertLogoReport: vi.fn(),
  getLogoReport: vi.fn(),
  closeLogoReport: vi.fn(async () => true),
  closeOpenLogoReportsForImage: vi.fn(async () => []),
}));
vi.mock("@/repositories/user-repository", () => ({ getUserContact: vi.fn() }));
vi.mock("@/lib/cloudinary-logo", () => ({ destroyLogo: vi.fn(async () => undefined) }));
vi.mock("@/lib/recaptcha", () => ({
  getRecaptchaToken: vi.fn((value: { recaptchaToken?: string } | null) => value?.recaptchaToken ?? null),
  verifyRecaptchaToken: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn(async () => {}) }));

const service = await import("@/services/logo-report-service");
const events = await import("@/repositories/event-repository");
const reports = await import("@/repositories/logo-report-repository");
const users = await import("@/repositories/user-repository");
const { destroyLogo } = await import("@/lib/cloudinary-logo");
const { sendEmail } = await import("@/lib/email");
const { verifyRecaptchaToken } = await import("@/lib/recaptcha");

const SECRET = "test-secret";
const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const OWNER_ID = "33333333-3333-4333-8333-333333333333";
const REPORT_ID = "22222222-2222-4222-8222-222222222222";
const LOGO = "https://res.cloudinary.com/x/image/upload/v1/upload/o/e.webp";
const OTHER_LOGO = "https://res.cloudinary.com/x/image/upload/v2/upload/o/e.webp";

const event = { id: EVENT_ID, ownerId: OWNER_ID, title: "Gartenparty", slug: "gartenparty-ab12", language: "en", logoUrl: LOGO, plan: "paid" };

const body = {
  target: "logo",
  reason: "copyright",
  details: "Das Bild gehört mir, ich habe es nie erlaubt.",
  name: "Mara Muster",
  email: "mara@example.com",
  goodFaith: true,
  recaptchaToken: "captcha-token",
};

const report = {
  id: REPORT_ID,
  eventId: EVENT_ID,
  target: "logo",
  logoUrl: LOGO,
  reason: "copyright",
  details: body.details,
  reporterName: body.name,
  reporterEmail: body.email,
  locale: "en",
  status: "open",
  createdAt: new Date("2026-12-17T10:00:00Z"),
  decidedAt: null,
};

const REMOVED_NOTE = "Der Absatz mit den Beleidigungen im Einladungstext";

const token = (kind: "logo_report" | "moderate" = "logo_report") => signFeedbackToken({ kind, id: REPORT_ID }, SECRET);

function mailsTo(address: string) {
  return vi.mocked(sendEmail).mock.calls.map(([mail]) => mail).filter((mail) => mail.to === address);
}

beforeEach(() => {
  vi.stubEnv("FEEDBACK_SECRET", SECRET);
  vi.stubEnv("FEEDBACK_ADMIN_EMAIL", "");
  vi.mocked(events.getEventForLogoReport).mockReset().mockResolvedValue(event);
  vi.mocked(events.clearEventLogoIf).mockReset().mockResolvedValue(true);
  vi.mocked(reports.insertLogoReport).mockReset().mockResolvedValue(report);
  vi.mocked(reports.getLogoReport).mockReset().mockResolvedValue(report);
  vi.mocked(reports.closeLogoReport).mockReset().mockResolvedValue(true);
  vi.mocked(reports.closeOpenLogoReportsForImage).mockReset().mockResolvedValue([]);
  vi.mocked(users.getUserContact).mockReset().mockResolvedValue({
    name: "Olga",
    email: "owner@example.com",
    locale: "ru",
    feedbackMails: true,
  });
  vi.mocked(verifyRecaptchaToken).mockReset().mockResolvedValue({ ok: true });
  vi.mocked(destroyLogo).mockClear();
  vi.mocked(sendEmail).mockReset().mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("submitLogoReport", () => {
  it("verifies the reCAPTCHA token before anything is stored or mailed", async () => {
    await service.submitLogoReport(EVENT_ID, body);
    expect(verifyRecaptchaToken).toHaveBeenCalledWith("captcha-token");
  });

  it("answers the reCAPTCHA error and stores and mails nothing when the token is missing or invalid", async () => {
    vi.mocked(verifyRecaptchaToken).mockResolvedValue({ ok: false, status: 400, error: err("recaptchaFailed") });
    const { recaptchaToken: _unused, ...withoutToken } = body;
    void _unused;
    for (const input of [withoutToken, body]) {
      expect(await service.submitLogoReport(EVENT_ID, input)).toEqual({
        ok: false,
        status: 400,
        error: err("recaptchaFailed"),
      });
    }
    expect(verifyRecaptchaToken).toHaveBeenNthCalledWith(1, null);
    expect(events.getEventForLogoReport).not.toHaveBeenCalled();
    expect(reports.insertLogoReport).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("lets a signed-in reporter skip the reCAPTCHA and uses the account's name and e-mail", async () => {
    vi.mocked(users.getUserContact).mockResolvedValue({
      name: "Konto Name",
      email: "konto@example.com",
      locale: "de",
      feedbackMails: true,
    });
    const { recaptchaToken: _unused, ...withoutToken } = body;
    void _unused;
    const posted = { ...withoutToken, name: "Fremd", email: "victim@example.org" };
    expect(await service.submitLogoReport(EVENT_ID, posted, "reporter-user")).toEqual({ ok: true });
    expect(users.getUserContact).toHaveBeenCalledWith("reporter-user");
    expect(verifyRecaptchaToken).not.toHaveBeenCalled();
    expect(reports.insertLogoReport).toHaveBeenCalledWith(
      expect.objectContaining({ reporterName: "Konto Name", reporterEmail: "konto@example.com" }),
    );
    expect(mailsTo("victim@example.org")).toEqual([]);
  });

  it("falls back to the e-mail's local part when the account has no name", async () => {
    vi.mocked(users.getUserContact).mockResolvedValue({
      name: null,
      email: "konto@example.com",
      locale: "de",
      feedbackMails: true,
    });
    await service.submitLogoReport(EVENT_ID, body, "reporter-user");
    expect(reports.insertLogoReport).toHaveBeenCalledWith(
      expect.objectContaining({ reporterName: "konto", reporterEmail: "konto@example.com" }),
    );
  });

  it("still needs the reCAPTCHA when the signed-in account has no e-mail", async () => {
    vi.mocked(users.getUserContact).mockResolvedValue(null);
    vi.mocked(verifyRecaptchaToken).mockResolvedValue({ ok: false, status: 400, error: err("recaptchaRequired") });
    const { recaptchaToken: _unused, ...withoutToken } = body;
    void _unused;
    expect(await service.submitLogoReport(EVENT_ID, withoutToken, "reporter-user")).toEqual({
      ok: false,
      status: 400,
      error: err("recaptchaRequired"),
    });
    expect(reports.insertLogoReport).not.toHaveBeenCalled();
  });

  it("stores the report for the current logo and mails reporter (event language) and admin", async () => {
    expect(await service.submitLogoReport(EVENT_ID, body)).toEqual({ ok: true });
    expect(reports.insertLogoReport).toHaveBeenCalledWith({
      eventId: EVENT_ID,
      target: "logo",
      logoUrl: LOGO,
      reason: "copyright",
      details: body.details,
      reporterName: "Mara Muster",
      reporterEmail: "mara@example.com",
      locale: "en",
    });

    const [received] = mailsTo("mara@example.com");
    expect(received.subject).toMatch(/report/i);
    expect(received.html).toContain('lang="en"');

    const [adminMail] = mailsTo("info@gastzilla.de");
    expect(adminMail.text).toContain("https://gastzilla.de/logo-meldung?t=");
    expect(adminMail.text).toContain(LOGO);
    expect(adminMail.text).toContain("https://gastzilla.de/event/gartenparty-ab12");
    expect(adminMail.html).toContain('<html lang="de">');
  });

  it("sends the admin mail to FEEDBACK_ADMIN_EMAIL when set", async () => {
    vi.stubEnv("FEEDBACK_ADMIN_EMAIL", "admin@example.com");
    await service.submitLogoReport(EVENT_ID, body);
    expect(mailsTo("admin@example.com")).toHaveLength(1);
    expect(mailsTo("info@gastzilla.de")).toHaveLength(0);
  });

  it("puts a token of the right kind and a 30 day expiry into the admin link", async () => {
    await service.submitLogoReport(EVENT_ID, body);
    const link = mailsTo("info@gastzilla.de")[0].text.match(/logo-meldung\?t=([^\s&]+)/)?.[1];
    const state = await service.getLogoReportState(decodeURIComponent(link ?? ""));
    expect(state.kind).toBe("open");
    const payload = JSON.parse(Buffer.from((link ?? "").split(".")[0], "base64url").toString());
    expect(payload.k).toBe("logo_report");
    expect(payload.id).toBe(REPORT_ID);
    expect(payload.exp).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("still stores the report without FEEDBACK_SECRET, mails the admin without link and logs", async () => {
    vi.stubEnv("FEEDBACK_SECRET", "");
    expect(await service.submitLogoReport(EVENT_ID, body)).toEqual({ ok: true });
    expect(reports.insertLogoReport).toHaveBeenCalled();
    const [adminMail] = mailsTo("info@gastzilla.de");
    expect(adminMail.text).toContain("FEEDBACK_SECRET");
    expect(adminMail.text).not.toContain("logo-meldung");
    expect(console.error).toHaveBeenCalled();
  });

  it("answers ok even when a mail fails", async () => {
    vi.mocked(sendEmail).mockRejectedValue(new Error("smtp down"));
    expect(await service.submitLogoReport(EVENT_ID, body)).toEqual({ ok: true });
  });

  it.each([
    ["no good faith tick", { ...body, goodFaith: false }],
    ["good faith as a string", { ...body, goodFaith: "true" }],
    ["unknown reason", { ...body, reason: "boring" }],
    ["short details", { ...body, details: "zu kurz" }],
    ["no name", { ...body, name: "" }],
    ["no email", { ...body, email: "" }],
    ["invalid email", { ...body, email: "nope" }],
    ["no body", null],
  ])("answers 400 for %s", async (_label, input) => {
    const result = await service.submitLogoReport(EVENT_ID, input);
    expect(result).toMatchObject({ ok: false, status: 400 });
    expect(reports.insertLogoReport).not.toHaveBeenCalled();
  });

  it("answers 404 for an event without a custom logo", async () => {
    vi.mocked(events.getEventForLogoReport).mockResolvedValue({ ...event, logoUrl: null });
    expect(await service.submitLogoReport(EVENT_ID, body)).toEqual({ ok: false, status: 404, error: err("logoReportNoLogo") });
    expect(reports.insertLogoReport).not.toHaveBeenCalled();
  });

  it("answers 404 for a logo report on a free event, even with a stored logo", async () => {
    vi.mocked(events.getEventForLogoReport).mockResolvedValue({ ...event, plan: "free" });
    expect(await service.submitLogoReport(EVENT_ID, body)).toEqual({ ok: false, status: 404, error: err("logoReportNoLogo") });
    expect(reports.insertLogoReport).not.toHaveBeenCalled();
  });

  it("stores a non-logo report without any image, ignoring a posted logoUrl", async () => {
    expect(await service.submitLogoReport(EVENT_ID, { ...body, target: "texts", logoUrl: "https://evil" })).toEqual({ ok: true });
    expect(reports.insertLogoReport).toHaveBeenCalledWith(
      expect.objectContaining({ target: "texts", logoUrl: null }),
    );
  });

  it("accepts a guest list report for an event without a logo", async () => {
    vi.mocked(events.getEventForLogoReport).mockResolvedValue({ ...event, logoUrl: null });
    expect(await service.submitLogoReport(EVENT_ID, { ...body, target: "guests" })).toEqual({ ok: true });
    expect(reports.insertLogoReport).toHaveBeenCalledWith(
      expect.objectContaining({ target: "guests", logoUrl: null }),
    );
  });

  it("answers 404 for an unknown event", async () => {
    vi.mocked(events.getEventForLogoReport).mockResolvedValue(undefined);
    expect(await service.submitLogoReport(EVENT_ID, body)).toEqual({ ok: false, status: 404, error: err("eventNotFound") });
  });

  it("answers 409 for a second open report by the same e-mail", async () => {
    vi.mocked(reports.insertLogoReport).mockResolvedValue("duplicate");
    expect(await service.submitLogoReport(EVENT_ID, body)).toEqual({ ok: false, status: 409, error: err("logoReportDuplicate") });
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe("getLogoReportState", () => {
  it("is invalid for a missing, foreign or garbage token", async () => {
    expect(await service.getLogoReportState(undefined)).toEqual({ kind: "invalid" });
    expect(await service.getLogoReportState("garbage")).toEqual({ kind: "invalid" });
    expect(await service.getLogoReportState(token("moderate"))).toEqual({ kind: "invalid" });
  });

  it("is open with the report and the event for an open report", async () => {
    expect(await service.getLogoReportState(token())).toMatchObject({
      kind: "open",
      report,
      event: { title: "Gartenparty", slug: "gartenparty-ab12", logoUrl: LOGO },
    });
  });

  it("exposes the event's current logo so the page can tell a replaced image", async () => {
    vi.mocked(events.getEventForLogoReport).mockResolvedValue({ ...event, logoUrl: OTHER_LOGO });
    expect(await service.getLogoReportState(token())).toMatchObject({ event: { logoUrl: OTHER_LOGO } });
  });

  it("is decided for a closed or deleted report", async () => {
    vi.mocked(reports.getLogoReport).mockResolvedValue({ ...report, status: "removed" });
    expect(await service.getLogoReportState(token())).toEqual({ kind: "decided" });
    vi.mocked(reports.getLogoReport).mockResolvedValue(undefined);
    expect(await service.getLogoReportState(token())).toEqual({ kind: "decided" });
  });
});

describe("decideLogoReport", () => {
  it("removes an unchanged logo: database, Cloudinary, status, owner and reporter mails", async () => {
    const result = await service.decideLogoReport({ token: token(), action: "remove", reason: "personal_rights" });
    expect(result).toEqual({ ok: true, result: "removed" });
    expect(events.clearEventLogoIf).toHaveBeenCalledWith(EVENT_ID, OWNER_ID, LOGO);
    expect(destroyLogo).toHaveBeenCalledWith(OWNER_ID, EVENT_ID);
    expect(reports.closeLogoReport).toHaveBeenCalledWith(REPORT_ID, "removed");

    const [ownerMail] = mailsTo("owner@example.com");
    expect(ownerMail.html).toContain('lang="ru"');
    expect(ownerMail.text).toContain("info@gastzilla.de");
    expect(ownerMail.replyTo).toBe("info@gastzilla.de");
    const [reporterMail] = mailsTo("mara@example.com");
    expect(reporterMail.html).toContain('lang="en"');
  });

  it("falls back to the reported reason when none is chosen", async () => {
    vi.mocked(users.getUserContact).mockResolvedValue({ name: "O", email: "owner@example.com", locale: "de", feedbackMails: true });
    await service.decideLogoReport({ token: token(), action: "remove" });
    expect(mailsTo("owner@example.com")[0].text).toContain("Urheberrecht");
  });

  it("answers 400 for an unknown action or reason", async () => {
    expect(await service.decideLogoReport({ token: token(), action: "burn" })).toMatchObject({ ok: false, status: 400 });
    expect(await service.decideLogoReport({ token: token(), action: "remove", reason: "x" })).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(events.clearEventLogoIf).not.toHaveBeenCalled();
  });

  it.each([
    ["another logo", { ...event, logoUrl: OTHER_LOGO }],
    ["no logo", { ...event, logoUrl: null }],
    ["no event", undefined],
  ])("is stale when the event has %s: nothing deleted, rejected, reporter told", async (_label, current) => {
    vi.mocked(events.getEventForLogoReport).mockResolvedValue(current);
    expect(await service.decideLogoReport({ token: token(), action: "remove" })).toEqual({ ok: true, result: "stale" });
    expect(events.clearEventLogoIf).not.toHaveBeenCalled();
    expect(destroyLogo).not.toHaveBeenCalled();
    expect(reports.closeLogoReport).toHaveBeenCalledWith(REPORT_ID, "rejected");
    expect(mailsTo("owner@example.com")).toHaveLength(0);
    expect(mailsTo("mara@example.com")[0].text).toContain("changed or removed");
  });

  it("rejects: status rejected, only the reporter is mailed", async () => {
    expect(await service.decideLogoReport({ token: token(), action: "reject" })).toEqual({ ok: true, result: "rejected" });
    expect(reports.closeLogoReport).toHaveBeenCalledWith(REPORT_ID, "rejected");
    expect(events.clearEventLogoIf).not.toHaveBeenCalled();
    expect(destroyLogo).not.toHaveBeenCalled();
    expect(mailsTo("owner@example.com")).toHaveLength(0);
    expect(mailsTo("mara@example.com")).toHaveLength(1);
  });

  it("is already_decided for a closed report, a lost race or a deleted report", async () => {
    vi.mocked(reports.getLogoReport).mockResolvedValue({ ...report, status: "rejected" });
    expect(await service.decideLogoReport({ token: token(), action: "remove" })).toEqual({ ok: true, result: "already_decided" });
    expect(events.clearEventLogoIf).not.toHaveBeenCalled();

    vi.mocked(reports.getLogoReport).mockResolvedValue(report);
    vi.mocked(reports.closeLogoReport).mockResolvedValue(false);
    expect(await service.decideLogoReport({ token: token(), action: "reject" })).toEqual({ ok: true, result: "already_decided" });

    vi.mocked(reports.getLogoReport).mockResolvedValue(undefined);
    expect(await service.decideLogoReport({ token: token(), action: "reject" })).toEqual({ ok: true, result: "already_decided" });
  });

  it("answers 403 for a token of the wrong kind or none", async () => {
    expect(await service.decideLogoReport({ token: token("moderate"), action: "remove" })).toMatchObject({ ok: false, status: 403 });
    expect(await service.decideLogoReport({ action: "remove" })).toMatchObject({ ok: false, status: 403 });
    expect(await service.decideLogoReport(null)).toMatchObject({ ok: false, status: 403 });
  });

  it("claims the report (open -> removed) before clearing the logo", async () => {
    const order: string[] = [];
    vi.mocked(reports.closeLogoReport).mockImplementation(async () => {
      order.push("claim");
      return true;
    });
    vi.mocked(events.clearEventLogoIf).mockImplementation(async () => {
      order.push("clear");
      return true;
    });
    vi.mocked(destroyLogo).mockImplementation(async () => void order.push("destroy"));
    await service.decideLogoReport({ token: token(), action: "remove" });
    expect(order).toEqual(["claim", "clear", "destroy"]);
  });

  it("does nothing when a concurrent decision already claimed the report", async () => {
    vi.mocked(reports.closeLogoReport).mockResolvedValue(false);
    expect(await service.decideLogoReport({ token: token(), action: "remove" })).toEqual({ ok: true, result: "already_decided" });
    expect(events.clearEventLogoIf).not.toHaveBeenCalled();
    expect(destroyLogo).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("destroys nothing and reports stale when the logo was replaced between read and update", async () => {
    vi.mocked(events.clearEventLogoIf).mockResolvedValue(false);
    expect(await service.decideLogoReport({ token: token(), action: "remove" })).toEqual({ ok: true, result: "stale" });
    expect(reports.closeLogoReport).toHaveBeenNthCalledWith(1, REPORT_ID, "removed");
    expect(reports.closeLogoReport).toHaveBeenNthCalledWith(2, REPORT_ID, "rejected", "removed");
    expect(destroyLogo).not.toHaveBeenCalled();
    expect(reports.closeOpenLogoReportsForImage).not.toHaveBeenCalled();
    expect(mailsTo("owner@example.com")).toHaveLength(0);
    expect(mailsTo("mara@example.com")[0].text).toContain("changed or removed");
  });

  it("closes all other open reports about the same image and mails their reporters the removal", async () => {
    vi.mocked(reports.closeOpenLogoReportsForImage).mockResolvedValue([
      { ...report, id: "44444444-4444-4444-8444-444444444444", reporterEmail: "zweite@example.com", locale: "de", status: "removed" },
    ]);
    expect(await service.decideLogoReport({ token: token(), action: "remove" })).toEqual({ ok: true, result: "removed" });
    expect(reports.closeOpenLogoReportsForImage).toHaveBeenCalledWith(EVENT_ID, LOGO);
    const [second] = mailsTo("zweite@example.com");
    expect(second.html).toContain('lang="de"');
    expect(mailsTo("mara@example.com")).toHaveLength(1);
  });

  it("still removes and answers ok when the owner mail fails", async () => {
    vi.mocked(sendEmail).mockRejectedValue(new Error("smtp down"));
    expect(await service.decideLogoReport({ token: token(), action: "remove" })).toEqual({ ok: true, result: "removed" });
    expect(events.clearEventLogoIf).toHaveBeenCalled();
  });
});

describe("decideLogoReport for reports without an image", () => {
  const textsReport = { ...report, target: "texts", logoUrl: null };

  beforeEach(() => {
    vi.mocked(reports.getLogoReport).mockResolvedValue(textsReport);
  });

  it("resolves: claims removed, mails owner (replyTo) and reporter, deletes and closes nothing else", async () => {
    expect(
      await service.decideLogoReport({ token: token(), action: "resolve", reason: "illegal", removedNote: REMOVED_NOTE }),
    ).toEqual({
      ok: true,
      result: "resolved",
    });
    expect(reports.closeLogoReport).toHaveBeenCalledTimes(1);
    expect(reports.closeLogoReport).toHaveBeenCalledWith(REPORT_ID, "removed");
    expect(destroyLogo).not.toHaveBeenCalled();
    expect(events.clearEventLogoIf).not.toHaveBeenCalled();
    expect(reports.closeOpenLogoReportsForImage).not.toHaveBeenCalled();

    const [ownerMail] = mailsTo("owner@example.com");
    expect(ownerMail.replyTo).toBe("info@gastzilla.de");
    expect(ownerMail.html).toContain('lang="ru"');
    expect(mailsTo("mara@example.com")).toHaveLength(1);
  });

  it("puts the removal note into the owner mail", async () => {
    await service.decideLogoReport({ token: token(), action: "resolve", removedNote: REMOVED_NOTE });
    const [ownerMail] = mailsTo("owner@example.com");
    expect(ownerMail.text).toContain(REMOVED_NOTE);
  });

  it("answers 400 without claiming when the removal note is missing, too short or too long", async () => {
    for (const removedNote of [undefined, "", "  ab ", 42, "x".repeat(501)]) {
      expect(await service.decideLogoReport({ token: token(), action: "resolve", removedNote })).toMatchObject({
        ok: false,
        status: 400,
      });
    }
    expect(reports.closeLogoReport).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("needs no removal note to reject", async () => {
    expect(await service.decideLogoReport({ token: token(), action: "reject" })).toEqual({ ok: true, result: "rejected" });
  });

  it("resolves even when the event has no owner (reporter is still told)", async () => {
    vi.mocked(events.getEventForLogoReport).mockResolvedValue({ ...event, ownerId: null });
    expect(await service.decideLogoReport({ token: token(), action: "resolve", removedNote: REMOVED_NOTE })).toEqual({
      ok: true,
      result: "resolved",
    });
    expect(mailsTo("owner@example.com")).toHaveLength(0);
    expect(mailsTo("mara@example.com")).toHaveLength(1);
  });

  it("answers 400 for resolve on a logo report and for remove on a non-logo report, changing nothing", async () => {
    vi.mocked(reports.getLogoReport).mockResolvedValue(report);
    expect(await service.decideLogoReport({ token: token(), action: "resolve", removedNote: REMOVED_NOTE })).toMatchObject({
      ok: false,
      status: 400,
    });
    vi.mocked(reports.getLogoReport).mockResolvedValue({ ...report, target: "guests", logoUrl: null });
    expect(await service.decideLogoReport({ token: token(), action: "remove" })).toMatchObject({ ok: false, status: 400 });
    expect(reports.closeLogoReport).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("rejects a report about something else: only the reporter is mailed", async () => {
    vi.mocked(reports.getLogoReport).mockResolvedValue({ ...report, target: "other", logoUrl: null });
    expect(await service.decideLogoReport({ token: token(), action: "reject" })).toEqual({ ok: true, result: "rejected" });
    expect(reports.closeLogoReport).toHaveBeenCalledWith(REPORT_ID, "rejected");
    expect(mailsTo("owner@example.com")).toHaveLength(0);
    expect(mailsTo("mara@example.com")).toHaveLength(1);
  });

  it("is already_decided when the claim is lost: no mail", async () => {
    vi.mocked(reports.closeLogoReport).mockResolvedValue(false);
    expect(await service.decideLogoReport({ token: token(), action: "resolve", removedNote: REMOVED_NOTE })).toEqual({
      ok: true,
      result: "already_decided",
    });
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
