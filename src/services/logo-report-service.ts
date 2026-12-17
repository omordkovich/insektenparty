import type { LogoReportRecord } from "@/db/schema";
import type { Locale } from "@/i18n/config";
import { err, type ErrorMessage } from "@/i18n/errors";
import { eventLocale } from "@/i18n/request-locale";
import { destroyLogo } from "@/lib/cloudinary-logo";
import { addDays, todayInBerlin } from "@/lib/date-poll";
import { sendEmail } from "@/lib/email";
import {
  displayedLogoUrl,
  LOGO_REPORT_LINK_VALID_DAYS,
  LOGO_REPORT_REASONS,
  type LogoReportReason,
  REMOVED_NOTE_MAX,
  REMOVED_NOTE_MIN,
  type ReportTarget,
} from "@/lib/event-logo";
import { getFeedbackSecret, signFeedbackToken, verifyFeedbackToken } from "@/lib/feedback-token";
import {
  buildContentOwnerRemovedMail,
  buildLogoOwnerRemovedMail,
  buildLogoReportAdminMail,
  buildLogoReportReceivedMail,
  buildLogoReportResultMail,
  type LogoReportOutcome,
} from "@/lib/logo-report-mails";
import { getRecaptchaToken, verifyRecaptchaToken } from "@/lib/recaptcha";
import { SITE_URL } from "@/lib/site";
import { isUuid, validateLogoReport } from "@/lib/validation";
import { clearEventLogoIf, getEventForLogoReport } from "@/repositories/event-repository";
import {
  closeLogoReport,
  closeOpenLogoReportsForImage,
  getLogoReport,
  insertLogoReport,
} from "@/repositories/logo-report-repository";
import { getUserContact } from "@/repositories/user-repository";

// "Verstoß melden" (DSA Art. 16/17): any visitor (behind a reCAPTCHA) reports
// the logo, texts, guest list or anything else of an event (target). The admin
// (info@gastzilla.de) decides with a signed link - like the feedback
// moderation, the page only READS and the buttons POST, because mail scanners
// open links. A logo report belongs to the logo URL that was reported: a logo
// the host has replaced since is never removed by an old report. Other
// targets are never deleted by the system: the admin settles them by hand.

const LINK_INVALID = err("feedbackLinkInvalid");
const DEFAULT_ADMIN_EMAIL = "info@gastzilla.de";

type Failure<S extends number> = { ok: false; status: S; error: ErrorMessage };

// The admin's "Was wurde entfernt?" note: trimmed, 3-500 characters, else null.
function removedNoteOf(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const note = value.trim();
  return note.length >= REMOVED_NOTE_MIN && note.length <= REMOVED_NOTE_MAX ? note : null;
}

function bodyRecord(body: unknown): Record<string, unknown> {
  return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
}

function eventLink(slug: string): string {
  return `${SITE_URL}/event/${slug}`;
}

// A mail that cannot be sent is logged, never an error for the caller: the
// report / the decision is already stored.
async function sendLogged(
  label: string,
  to: string,
  mail: { subject: string; text: string; html: string; replyTo?: string },
): Promise<void> {
  try {
    await sendEmail({ to, ...mail });
  } catch (error) {
    console.error(`Logo report: ${label} mail failed:`, error);
  }
}

// The id behind a valid logo report token, else null.
function reportIdOf(token: unknown): string | null {
  const secret = getFeedbackSecret();
  if (!secret || typeof token !== "string") return null;
  const payload = verifyFeedbackToken(token, "logo_report", secret, todayInBerlin());
  return payload && isUuid(payload.id) ? payload.id : null;
}

// --- Report ---------------------------------------------------------------------

// `reporterId`: the signed-in visitor, if any. Their name and e-mail come from
// the account (whatever the body says), so the confirmation mail can only reach
// their own verified address - then no reCAPTCHA is needed. Everyone else (and
// an account without e-mail) is checked by reCAPTCHA first, before validation,
// insert and mails: the endpoint is open and mails the address typed in.
export async function submitLogoReport(
  eventId: string,
  body: unknown,
  reporterId?: string,
): Promise<{ ok: true } | Failure<400 | 404 | 409 | 500>> {
  const account = reporterId ? await getAccountReporter(reporterId) : null;
  if (!account) {
    const recaptcha = await verifyRecaptchaToken(getRecaptchaToken(body));
    if (!recaptcha.ok) return { ok: false, status: recaptcha.status as 400 | 500, error: recaptcha.error };
  }

  const input = validateLogoReport(account ? { ...bodyRecord(body), ...account } : bodyRecord(body));
  if (!input.ok) return { ok: false, status: 400, error: input.error };

  const event = await getEventForLogoReport(eventId);
  if (!event) return { ok: false, status: 404, error: err("eventNotFound") };
  // Only a logo report needs a logo, and only a paid event shows its logo
  // (a free event keeps a stored one hidden); a posted logoUrl is never trusted.
  const { target } = input.value;
  const shownLogo = displayedLogoUrl(event);
  if (target === "logo" && !shownLogo) return { ok: false, status: 404, error: err("logoReportNoLogo") };

  const locale = eventLocale(event);
  const stored = await insertLogoReport({
    eventId,
    target,
    logoUrl: target === "logo" ? shownLogo : null,
    reason: input.value.reason,
    details: input.value.details,
    reporterName: input.value.name,
    reporterEmail: input.value.email,
    locale,
  });
  if (stored === "duplicate") return { ok: false, status: 409, error: err("logoReportDuplicate") };

  await sendLogged(
    "confirmation",
    stored.reporterEmail,
    buildLogoReportReceivedMail({ eventTitle: event.title, target }, locale),
  );
  await sendAdminMail(stored, event.title, event.slug);
  return { ok: true };
}

// Name and e-mail of a signed-in reporter (also shown in the report dialog);
// null when the account has no e-mail (then: the public way, with reCAPTCHA).
export async function getAccountReporter(userId: string): Promise<{ name: string; email: string } | null> {
  const contact = await getUserContact(userId);
  if (!contact?.email) return null;
  return { name: contact.name?.trim() || contact.email.split("@")[0], email: contact.email };
}

async function sendAdminMail(report: LogoReportRecord, eventTitle: string, slug: string): Promise<void> {
  const secret = getFeedbackSecret();
  let reviewLink: string | null = null;
  if (secret) {
    const token = signFeedbackToken(
      { kind: "logo_report", id: report.id, exp: addDays(todayInBerlin(), LOGO_REPORT_LINK_VALID_DAYS) },
      secret,
    );
    reviewLink = `${SITE_URL}/logo-meldung?t=${encodeURIComponent(token)}`;
  } else {
    // The report waits in the database; without the secret there is no link.
    console.error(`Logo report ${report.id}: FEEDBACK_SECRET is not set, the admin mail has no review link.`);
  }
  await sendLogged(
    "admin",
    process.env.FEEDBACK_ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL,
    buildLogoReportAdminMail({
      eventTitle,
      eventLink: eventLink(slug),
      target: report.target as ReportTarget,
      imageUrl: report.logoUrl,
      reason: report.reason as LogoReportReason,
      details: report.details,
      reporterName: report.reporterName,
      reporterEmail: report.reporterEmail,
      createdAt: report.createdAt,
      reviewLink,
    }),
  );
}

// --- Review page (admin) --------------------------------------------------------

export type LogoReportState =
  | { kind: "invalid" }
  | { kind: "decided" }
  | { kind: "open"; report: LogoReportRecord; event: { title: string; slug: string; logoUrl: string | null } | null };

export async function getLogoReportState(token: string | undefined): Promise<LogoReportState> {
  const id = reportIdOf(token);
  if (!id) return { kind: "invalid" };
  const report = await getLogoReport(id);
  if (!report || report.status !== "open") return { kind: "decided" };
  const event = await getEventForLogoReport(report.eventId);
  return { kind: "open", report, event: event ? { title: event.title, slug: event.slug, logoUrl: event.logoUrl } : null };
}

// --- Decision -------------------------------------------------------------------

export type LogoReportDecision = "removed" | "resolved" | "rejected" | "stale" | "already_decided";

export async function decideLogoReport(
  body: unknown,
): Promise<{ ok: true; result: LogoReportDecision } | Failure<400 | 403>> {
  const { token, action, reason, removedNote } = bodyRecord(body);
  const id = reportIdOf(token);
  if (!id) return { ok: false, status: 403, error: LINK_INVALID };
  if (action !== "remove" && action !== "resolve" && action !== "reject") return { ok: false, status: 400, error: err("invalidRequest") };
  if (reason !== undefined && !LOGO_REPORT_REASONS.includes(reason as LogoReportReason)) {
    return { ok: false, status: 400, error: err("invalidRequest") };
  }
  // The host must hear what was removed (DSA Art. 17(3)): required for
  // "resolve", checked before anything is claimed.
  const note = action === "resolve" ? removedNoteOf(removedNote) : null;
  if (action === "resolve" && note === null) return { ok: false, status: 400, error: err("invalidRequest") };

  const report = await getLogoReport(id);
  if (!report || report.status !== "open") return { ok: true, result: "already_decided" };
  const event = await getEventForLogoReport(report.eventId);
  const reporterLocale = eventLocale({ language: report.locale });
  const eventTitle = event?.title ?? "";
  const target = report.target as ReportTarget;

  // "remove" deletes the image, so it exists for the logo only; every other
  // target is settled by hand ("resolve"). A mismatch changes nothing.
  if (action === (target === "logo" ? "resolve" : "remove")) {
    return { ok: false, status: 400, error: err("invalidRequest") };
  }

  const mailReporter = (to: string, locale: Locale, outcome: LogoReportOutcome) =>
    sendLogged("result", to, buildLogoReportResultMail({ eventTitle, outcome, target }, locale));

  // Claim first: only the request that moves the report out of "open" acts.
  const claim = (status: "removed" | "rejected") => closeLogoReport(report.id, status);

  const reject = async (outcome: "rejected" | "stale") => {
    if (!(await claim("rejected"))) return { ok: true, result: "already_decided" } as const;
    await mailReporter(report.reporterEmail, reporterLocale, outcome);
    return { ok: true, result: outcome } as const;
  };

  if (action === "reject") return reject("rejected");

  if (action === "resolve") {
    // Nothing is deleted by the system: the admin dealt with the content
    // himself. Only this report is closed.
    if (!(await claim("removed"))) return { ok: true, result: "already_decided" };
    if (event) {
      await notifyOwner(
        event,
        (reason as LogoReportReason | undefined) ?? (report.reason as LogoReportReason),
        target,
        note ?? "",
      );
    }
    await mailReporter(report.reporterEmail, reporterLocale, "removed");
    return { ok: true, result: "resolved" };
  }

  // Remove - but only the very image that was reported. A host without
  // account cannot own a logo, so a missing owner counts as "changed" too.
  const reportedLogo = report.logoUrl;
  if (!reportedLogo || !event || !event.ownerId || event.logoUrl !== reportedLogo) return reject("stale");

  if (!(await claim("removed"))) return { ok: true, result: "already_decided" };

  // Compare-and-set: the logo may have been replaced since the read above.
  // Then nothing is destroyed and the claimed report becomes "rejected".
  const cleared = await clearEventLogoIf(event.id, event.ownerId, reportedLogo);
  if (!cleared) {
    await closeLogoReport(report.id, "rejected", "removed");
    await mailReporter(report.reporterEmail, reporterLocale, "stale");
    return { ok: true, result: "stale" };
  }
  await destroyLogo(event.ownerId, event.id);

  // The image is gone: every other open report about it is settled too
  // (DSA Art. 16(5): each reporter hears the result).
  let others: LogoReportRecord[] = [];
  try {
    others = await closeOpenLogoReportsForImage(event.id, reportedLogo);
  } catch (error) {
    console.error("Logo report: closing the other reports failed:", error);
  }
  await notifyOwner(event, (reason as LogoReportReason | undefined) ?? (report.reason as LogoReportReason), "logo", "");
  await mailReporter(report.reporterEmail, reporterLocale, "removed");
  for (const other of others) {
    await mailReporter(other.reporterEmail, eventLocale({ language: other.locale }), "removed");
  }
  return { ok: true, result: "removed" };
}

async function notifyOwner(
  event: { ownerId: string | null; title: string; slug: string },
  reason: LogoReportReason,
  target: ReportTarget,
  removedNote: string,
): Promise<void> {
  if (!event.ownerId) return;
  let contact: Awaited<ReturnType<typeof getUserContact>>;
  try {
    contact = await getUserContact(event.ownerId);
  } catch (error) {
    console.error("Logo report: owner lookup failed:", error);
    return;
  }
  if (!contact?.email) return;
  const locale: Locale = contact.locale;
  const link = eventLink(event.slug);
  const mail =
    target === "logo"
      ? buildLogoOwnerRemovedMail({ eventTitle: event.title, reason, eventLink: link }, locale)
      : buildContentOwnerRemovedMail({ eventTitle: event.title, target, reason, removedNote, eventLink: link }, locale);
  await sendLogged("owner", contact.email, { ...mail, replyTo: DEFAULT_ADMIN_EMAIL });
}
