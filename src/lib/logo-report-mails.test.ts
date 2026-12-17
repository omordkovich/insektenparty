import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/config";
import {
  buildContentOwnerRemovedMail,
  buildLogoOwnerRemovedMail,
  buildLogoReportAdminMail,
  buildLogoReportReceivedMail,
  buildLogoReportResultMail,
  logoReasonLabel,
  reportTargetLabel,
} from "@/lib/logo-report-mails";

// Hostile input the mails must escape. Built from parts so the IDE does not
// inspect it as an HTML <img> tag (the string itself stays the same).
const EVIL = ["<", "img src=x onerror=\"a()\">", "&"].join("");
const LONG_DASHES = /[\u2012\u2013\u2014\u2015]/;

const admin = {
  eventTitle: EVIL,
  eventLink: "https://gastzilla.de/event/x?a=1&b=2",
  target: "logo" as const,
  imageUrl: "https://res.cloudinary.com/x/image/upload/v1/upload/o/e.webp",
  reason: "copyright" as const,
  details: EVIL,
  reporterName: EVIL,
  reporterEmail: "melder@example.com",
  createdAt: new Date("2026-12-17T10:00:00Z"),
  reviewLink: "https://gastzilla.de/logo-meldung?t=abc.def",
};

describe("buildLogoReportAdminMail", () => {
  it("is German and carries image, event, reason, details, reporter and link", () => {
    const mail = buildLogoReportAdminMail(admin);
    expect(mail.subject).toContain("Bild");
    expect(mail.text).toContain(admin.imageUrl);
    expect(mail.text).toContain(admin.eventLink);
    expect(mail.text).toContain("Urheberrecht");
    expect(mail.text).toContain(EVIL);
    expect(mail.text).toContain("melder@example.com");
    expect(mail.text).toContain(admin.reviewLink);
    expect(mail.html.startsWith('<!doctype html><html lang="de">')).toBe(true);
  });

  it("escapes every given value in the HTML part", () => {
    const mail = buildLogoReportAdminMail(admin);
    expect(mail.html).not.toContain("<img src=x");
    expect(mail.html).toContain("&lt;img src=x onerror=&quot;a()&quot;&gt;&amp;");
    expect(mail.html).toContain("https://gastzilla.de/event/x?a=1&amp;b=2");
  });

  it("has no image and names the target for a report without logo", () => {
    const mail = buildLogoReportAdminMail({ ...admin, target: "texts", imageUrl: null });
    expect(mail.html).not.toContain("<img");
    expect(mail.text).not.toContain("Bild: ");
    expect(mail.text).toContain(reportTargetLabel("texts", "de"));
    expect(mail.html).toContain(reportTargetLabel("texts", "de"));
  });

  it("names the target for a logo report too", () => {
    const mail = buildLogoReportAdminMail(admin);
    expect(mail.text).toContain(reportTargetLabel("logo", "de"));
    expect(mail.html).toContain("<img");
  });

  it("says so (without a link) when the secret is missing", () => {
    const mail = buildLogoReportAdminMail({ ...admin, reviewLink: null });
    expect(mail.text).toContain("FEEDBACK_SECRET");
    expect(mail.html).not.toContain("logo-meldung");
  });
});

describe("mails to reporter and owner", () => {
  it.each(LOCALES)("received mail in %s", (locale) => {
    const mail = buildLogoReportReceivedMail({ eventTitle: EVIL, target: "logo" }, locale);
    expect(mail.subject.length).toBeGreaterThan(5);
    expect(mail.html.startsWith(`<!doctype html><html lang="${locale}">`)).toBe(true);
    expect(mail.html).not.toContain("<img src=x");
    expect(mail.html).toContain("&lt;img src=x");
  });

  it.each(LOCALES)("result mails in %s for all outcomes", (locale) => {
    const subjects = new Set<string>();
    for (const outcome of ["removed", "rejected", "stale"] as const) {
      const mail = buildLogoReportResultMail({ eventTitle: EVIL, outcome, target: "logo" }, locale);
      expect(mail.html).not.toContain("<img src=x");
      expect(mail.text).toContain(EVIL);
      subjects.add(mail.text);
    }
    expect(subjects.size).toBe(3);
  });

  it("tells the stale reporter the host changed or removed the image", () => {
    const mail = buildLogoReportResultMail({ eventTitle: "Party", outcome: "stale", target: "logo" }, "de");
    expect(mail.text).toContain("Das Bild wurde inzwischen vom Gastgeber geändert oder entfernt");
  });

  it.each(LOCALES)("owner mail in %s with reason, appeal address and event link", (locale) => {
    const mail = buildLogoOwnerRemovedMail(
      { eventTitle: EVIL, reason: "personal_rights", eventLink: "https://gastzilla.de/event/x?a=1&b=2" },
      locale,
    );
    expect(mail.text).toContain("info@gastzilla.de");
    expect(mail.text).toContain("https://gastzilla.de/event/x?a=1&b=2");
    expect(mail.html).toContain("https://gastzilla.de/event/x?a=1&amp;b=2");
    expect(mail.html).not.toContain("<img src=x");
    expect(mail.html.startsWith(`<!doctype html><html lang="${locale}">`)).toBe(true);
  });

  it.each([
    ["de", /gerichtlich/],
    ["en", /challenge the removal in court/],
    ["ru", /в суде/],
  ] as const)("owner mail in %s names the court route (DSA Art. 17(3)(f))", (locale, pattern) => {
    const mail = buildLogoOwnerRemovedMail({ eventTitle: "P", reason: "illegal", eventLink: "https://x.de" }, locale);
    expect(mail.text).toMatch(pattern);
  });

  it("names a different reason per reason", () => {
    const texts = (["illegal", "copyright", "personal_rights", "other"] as const).map(
      (reason) => buildLogoOwnerRemovedMail({ eventTitle: "P", reason, eventLink: "https://x.de" }, "de").text,
    );
    expect(new Set(texts).size).toBe(4);
  });

  it.each(LOCALES)("result mail in %s for removed non-logo content does not mention an image", (locale) => {
    const logo = buildLogoReportResultMail({ eventTitle: "Party", outcome: "removed", target: "logo" }, locale);
    const texts = buildLogoReportResultMail({ eventTitle: "Party", outcome: "removed", target: "texts" }, locale);
    expect(texts.text).toContain("Party");
    expect(texts.text).not.toBe(logo.text);
    expect(texts.text).not.toMatch(/Bild|Logo|image|logo|picture|изображени|логотип|картин/i);
  });

  it.each(LOCALES)("received mail in %s for non-logo content does not mention an image", (locale) => {
    const logo = buildLogoReportReceivedMail({ eventTitle: "Party", target: "logo" }, locale);
    for (const target of ["texts", "guests", "other"] as const) {
      const mail = buildLogoReportReceivedMail({ eventTitle: "Party", target }, locale);
      expect(mail.text).toContain("Party");
      expect(mail.text).not.toBe(logo.text);
      expect(`${mail.subject} ${mail.text}`).not.toMatch(/Bild|Logo|image|logo|picture|изображени|логотип|картин/i);
    }
  });

  it.each(LOCALES)("content owner mail in %s with area, reason, appeal address, court route and event link", (locale) => {
    const mail = buildContentOwnerRemovedMail(
      {
        eventTitle: EVIL,
        target: "guests",
        reason: "personal_rights",
        removedNote: "Die Gästeliste mit <b>Namen</b>",
        eventLink: "https://gastzilla.de/event/x?a=1&b=2",
      },
      locale,
    );
    expect(mail.text).toContain(reportTargetLabel("guests", locale));
    expect(mail.text).toContain(logoReasonLabel("personal_rights", locale));
    expect(mail.text).toContain("info@gastzilla.de");
    expect(mail.text).toContain("https://gastzilla.de/event/x?a=1&b=2");
    expect(mail.html).toContain("https://gastzilla.de/event/x?a=1&amp;b=2");
    expect(mail.html).not.toContain("<img src=x");
    expect(mail.html).toContain("&lt;img src=x");
    expect(mail.html.startsWith(`<!doctype html><html lang="${locale}">`)).toBe(true);
  });

  it.each([
    ["de", "Was entfernt wurde:"],
    ["en", "What was removed:"],
    ["ru", "Что удалено:"],
  ] as const)("content owner mail in %s says what was removed, HTML-escaped", (locale, label) => {
    const mail = buildContentOwnerRemovedMail(
      {
        eventTitle: "P",
        target: "texts",
        reason: "illegal",
        removedNote: "Absatz <script>x</script> & mehr",
        eventLink: "https://x.de",
      },
      locale,
    );
    expect(mail.text).toContain(`${label} Absatz <script>x</script> & mehr`);
    expect(mail.html).toContain(label);
    expect(mail.html).toContain("Absatz &lt;script&gt;x&lt;/script&gt; &amp; mehr");
    expect(mail.html).not.toContain("<script>");
  });

  it.each([
    ["de", /gerichtlich/],
    ["en", /challenge the removal in court/],
    ["ru", /в суде/],
  ] as const)("content owner mail in %s names the court route", (locale, pattern) => {
    const mail = buildContentOwnerRemovedMail({ eventTitle: "P", target: "texts", reason: "illegal", removedNote: "Text", eventLink: "https://x.de" }, locale);
    expect(mail.text).toMatch(pattern);
  });

  it("never uses a long dash", () => {
    for (const locale of LOCALES) {
      const mails = [
        buildLogoReportAdminMail(admin),
        buildLogoReportReceivedMail({ eventTitle: "P", target: "logo" }, locale),
        buildLogoReportReceivedMail({ eventTitle: "P", target: "guests" }, locale),
        buildLogoReportResultMail({ eventTitle: "P", outcome: "removed", target: "logo" }, locale),
        buildLogoReportResultMail({ eventTitle: "P", outcome: "rejected", target: "logo" }, locale),
        buildLogoReportResultMail({ eventTitle: "P", outcome: "stale", target: "logo" }, locale),
        buildLogoOwnerRemovedMail({ eventTitle: "P", reason: "illegal", eventLink: "https://x.de" }, locale),
        buildLogoReportResultMail({ eventTitle: "P", outcome: "removed", target: "texts" }, locale),
        buildContentOwnerRemovedMail({ eventTitle: "P", target: "other", reason: "illegal", removedNote: "Text", eventLink: "https://x.de" }, locale),
      ];
      for (const mail of mails) {
        expect(`${mail.subject}${mail.text}${mail.html}`).not.toMatch(LONG_DASHES);
      }
    }
  });
});
