import type { Locale } from "@/i18n/config";
import { serverTranslator } from "@/i18n/translator";
import type { LogoReportReason, ReportTarget } from "@/lib/event-logo";
import { button, escapeHtml, GREEN, layout, paragraph } from "@/lib/mail-html";

// Mails of "Verstoß melden" (logo, texts, guest list, other): confirmation and result to the reporter (event
// language), removal notice to the owner (account language) and the review
// mail to the admin (German). Plain text plus simple HTML; every value put
// into the HTML goes through escapeHtml (or paragraph/button, which do).

type Mail = { subject: string; text: string; html: string };

const AMBER = "#b45309";

const REASON_KEYS = {
  illegal: "logoReasonIllegal",
  copyright: "logoReasonCopyright",
  personal_rights: "logoReasonPersonalRights",
  other: "logoReasonOther",
} as const satisfies Record<LogoReportReason, string>;

export function logoReasonLabel(reason: LogoReportReason, locale: Locale): string {
  return serverTranslator(locale, "mail")(REASON_KEYS[reason]);
}

const TARGET_KEYS = {
  logo: "reportTargetLogo",
  texts: "reportTargetTexts",
  guests: "reportTargetGuests",
  other: "reportTargetOther",
} as const satisfies Record<ReportTarget, string>;

export function reportTargetLabel(target: ReportTarget, locale: Locale): string {
  return serverTranslator(locale, "mail")(TARGET_KEYS[target]);
}

// To the reporter right after the report.
// Only a logo report is about an image; the other targets get neutral wording.
export function buildLogoReportReceivedMail(input: { eventTitle: string; target: ReportTarget }, locale: Locale): Mail {
  const t = serverTranslator(locale, "mail");
  const logo = input.target === "logo";
  const text = t(logo ? "logoReportReceivedText" : "reportReceivedText", { title: input.eventTitle });
  return {
    subject: t(logo ? "logoReportReceivedSubject" : "reportReceivedSubject", { title: input.eventTitle }),
    text,
    html: layout(paragraph(text), locale),
  };
}

export type LogoReportOutcome = "removed" | "rejected" | "stale";

const RESULT_KEYS = {
  removed: "logoReportResultRemoved",
  rejected: "logoReportResultRejected",
  stale: "logoReportResultStale",
} as const satisfies Record<LogoReportOutcome, string>;

const NEUTRAL_RESULT_KEYS = {
  removed: "reportResultRemoved",
  rejected: "reportResultRejected",
} as const;

// To the reporter once the admin decided. Only a logo report is about an
// image; the other targets get neutral texts.
export function buildLogoReportResultMail(
  input: { eventTitle: string; outcome: LogoReportOutcome; target: ReportTarget },
  locale: Locale,
): Mail {
  const t = serverTranslator(locale, "mail");
  const neutral = input.target !== "logo" && input.outcome !== "stale";
  const key = neutral ? NEUTRAL_RESULT_KEYS[input.outcome as "removed" | "rejected"] : RESULT_KEYS[input.outcome];
  const text = t(key, { title: input.eventTitle });
  return {
    subject: t(neutral ? "reportResultSubject" : "logoReportResultSubject", { title: input.eventTitle }),
    text,
    html: layout(paragraph(text), locale),
  };
}

// To the host when the admin removed the logo: reason and how to object.
export function buildLogoOwnerRemovedMail(
  input: { eventTitle: string; reason: LogoReportReason; eventLink: string },
  locale: Locale,
): Mail {
  const t = serverTranslator(locale, "mail");
  const body = t("logoOwnerRemovedText", {
    title: input.eventTitle,
    reason: logoReasonLabel(input.reason, locale),
  });
  const text = [body, "", t("logoOwnerEventLine", { link: input.eventLink })].join("\n");
  const html = layout(
    body
      .split("\n\n")
      .map((block) => paragraph(block))
      .join("") + `<p style="margin:8px 0 0">${button(input.eventLink, t("orderEventButton"), GREEN)}</p>`,
    locale,
  );
  return { subject: t("logoOwnerRemovedSubject", { title: input.eventTitle }), text, html };
}

// To the host when the admin removed texts, guest list or other content:
// area, what exactly was removed (the admin's note, HTML-escaped by
// paragraph), reason and how to object (DSA Art. 17(3)).
export function buildContentOwnerRemovedMail(
  input: {
    eventTitle: string;
    target: Exclude<ReportTarget, "logo">;
    reason: LogoReportReason;
    removedNote: string;
    eventLink: string;
  },
  locale: Locale,
): Mail {
  const t = serverTranslator(locale, "mail");
  const body = t("contentOwnerRemovedText", {
    title: input.eventTitle,
    area: reportTargetLabel(input.target, locale),
    removed: input.removedNote,
    reason: logoReasonLabel(input.reason, locale),
  });
  const text = [body, "", t("logoOwnerEventLine", { link: input.eventLink })].join("\n");
  const html = layout(
    body
      .split("\n\n")
      .map((block) => paragraph(block))
      .join("") + `<p style="margin:8px 0 0">${button(input.eventLink, t("orderEventButton"), GREEN)}</p>`,
    locale,
  );
  return { subject: t("contentOwnerRemovedSubject", { title: input.eventTitle }), text, html };
}

// To info@gastzilla.de (German only): the report and the link to decide.
// `reviewLink` is null when FEEDBACK_SECRET is missing (no signed link possible).
export function buildLogoReportAdminMail(input: {
  eventTitle: string;
  eventLink: string;
  target: ReportTarget;
  imageUrl: string | null;
  reason: LogoReportReason;
  details: string;
  reporterName: string;
  reporterEmail: string;
  createdAt: Date;
  reviewLink: string | null;
}): Mail {
  const date = input.createdAt.toLocaleString("de-DE", { timeZone: "Europe/Berlin" });
  const reason = logoReasonLabel(input.reason, "de");
  const headline = input.imageUrl
    ? "Neue Meldung - das Bild bleibt, bis du entscheidest."
    : "Neue Meldung - der Inhalt bleibt, bis du entscheidest.";
  const lines = [
    `Event: ${input.eventTitle}`,
    `Event-Seite: ${input.eventLink}`,
    `Gemeldet: ${reportTargetLabel(input.target, "de")}`,
    ...(input.imageUrl ? [`Bild: ${input.imageUrl}`] : []),
    `Grund: ${reason}`,
    `Melder: ${input.reporterName} (${input.reporterEmail})`,
    `Eingegangen: ${date}`,
  ];
  const missingSecret =
    "Kein Prüf-Link: FEEDBACK_SECRET ist nicht gesetzt. Die Meldung ist gespeichert, aber ohne den Schlüssel lässt sich kein Link erzeugen.";
  const text = [
    headline,
    "",
    ...lines,
    "",
    "Begründung:",
    input.details,
    "",
    input.reviewLink ? `Meldung prüfen: ${input.reviewLink}` : missingSecret,
  ].join("\n");
  const html = layout(
    paragraph(headline, "font-weight:bold") +
      (input.imageUrl
        ? `<img src="${escapeHtml(input.imageUrl)}" alt="" width="128" height="128" style="display:block;margin:0 0 16px;border-radius:999px;object-fit:cover">`
        : "") +
      lines.map((line) => paragraph(line, "margin:0 0 4px;font-size:14px;color:#52525b")).join("") +
      `<blockquote style="margin:16px 0;padding:12px 16px;border-left:4px solid ${AMBER};background:#fdf6ec;line-height:1.5;white-space:pre-wrap">${escapeHtml(input.details)}</blockquote>` +
      (input.reviewLink
        ? `<p style="margin:24px 0 0">${button(input.reviewLink, "Meldung prüfen", GREEN)}</p>`
        : paragraph(missingSecret, `color:${AMBER}`)),
    "de",
  );
  return { subject: `${input.target === "logo" ? "Bildmeldung" : "Meldung"} zu „${input.eventTitle}“ - bitte prüfen`, text, html };
}
