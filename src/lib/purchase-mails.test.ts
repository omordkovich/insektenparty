import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LEGAL_CONTENT } from "@/components/legal";
import { LOCALES } from "@/i18n/config";
import { serverTranslator } from "@/i18n/translator";
import { legalAttachments, staticMarkup } from "@/lib/legal-attachments";
import { escapeHtml } from "@/lib/mail-html";
import {
  buildNoEffectDigestMail,
  buildOrderConfirmationMail,
  buildPurchaseAdminMail,
  buildWithdrawalReceiptMail,
  orderNumberOf,
  productLabel,
} from "@/lib/purchase-mails";

const LINK = "https://gastzilla.de/?konto=kaeufe";
const ORDER = {
  orderNumber: "0B5C1F0E",
  productLabel: "Ohne GASTZILLA-Hinweis",
  target: "Sommerfest <b>2027</b>",
  amountCents: 299,
  paidAt: new Date("2026-12-08T10:00:00Z"),
  purchasesLink: LINK,
};
const LONG_DASH = new RegExp(`[${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`);
const WAIVER =
  "Du hast ausdrücklich zugestimmt, dass wir die Erweiterung sofort freischalten, und bestätigt, dass dein Widerrufsrecht damit erlischt.";

describe("orderNumberOf", () => {
  it("is the first 8 hex chars of the purchase id, upper case", () => {
    expect(orderNumberOf("0b5c1f0e-6a43-4a35-9d3b-2f8f6f1d3c11")).toBe("0B5C1F0E");
  });
});

describe("productLabel", () => {
  // The event is created with the payment: the confirmation must not call
  // it a credit (same name as in "Meine Käufe").
  it.each(LOCALES)("names paid_event as in Meine Käufe (%s)", (locale) => {
    expect(productLabel("paid_event", locale)).toBe(serverTranslator(locale, "auth")("purchaseProductPaidEvent"));
    expect(productLabel("paid_event", locale)).not.toMatch(/Guthaben|credit|Кредит/i);
  });
});

describe("buildOrderConfirmationMail", () => {
  it("has everything the German confirmation needs", () => {
    const mail = buildOrderConfirmationMail(ORDER, "de");
    for (const part of ["0B5C1F0E", "Ohne GASTZILLA-Hinweis", "2,99 €", "darin 19 % USt.: 0,48 €", "BALODEC", "Inh. Oleg Mordkovich", "Am Mutzbach 24", "51069 Köln", WAIVER, LINK, "08.12.2026"]) {
      expect(mail.text).toContain(part);
    }
    expect(mail.subject).toContain("0B5C1F0E");
    expect(mail.text).toContain("Meine Käufe / Vertrag widerrufen");
    expect(mail.html).toContain(WAIVER);
    expect(mail.html).toContain("darin 19 % USt.: 0,48 €");
    expect(mail.html).toContain(`href="${escapeHtml(LINK)}"`);
  });

  it("escapes the target in the HTML", () => {
    const mail = buildOrderConfirmationMail(ORDER, "de");
    expect(mail.html).toContain("Sommerfest &lt;b&gt;2027&lt;/b&gt;");
    expect(mail.html).not.toContain("<b>2027");
    expect(mail.text).toContain("Sommerfest <b>2027</b>");
  });

  it("links the target event when there is a link", () => {
    const link = "https://gastzilla.de/event/mein-event-ab12";
    const mail = buildOrderConfirmationMail({ ...ORDER, targetLink: link }, "de");
    expect(mail.text).toContain(`Zum Event: ${link}`);
    expect(mail.html).toContain(`href="${escapeHtml(link)}"`);
    expect(mail.html).toContain(">Zum Event</a>");
  });

  it.each(["en", "ru"] as const)("has the event link text in %s", (locale) => {
    const link = "https://gastzilla.de/event/x";
    const mail = buildOrderConfirmationMail({ ...ORDER, targetLink: link }, locale);
    expect(mail.text).toContain(link);
    expect(mail.text).not.toContain("Zum Event");
  });

  it("has no event link without one", () => {
    const mail = buildOrderConfirmationMail(ORDER, "de");
    expect(mail.text).not.toContain("Zum Event");
    expect(mail.html).not.toContain("Zum Event");
  });

  it("leaves out the target line without a target", () => {
    const mail = buildOrderConfirmationMail({ ...ORDER, target: null }, "de");
    expect(mail.text).not.toContain("Für:");
  });

  it.each(["de", "en", "ru"] as const)("declares the language %s in the HTML", (locale) => {
    const mail = buildOrderConfirmationMail(ORDER, locale);
    expect(mail.html.startsWith(`<!doctype html><html lang="${locale}">`)).toBe(true);
  });

  it("writes English prices and the English waiver", () => {
    const mail = buildOrderConfirmationMail(ORDER, "en");
    expect(mail.text).toContain("€2.99");
    expect(mail.text).toContain("€0.48");
    expect(mail.text).toContain("right of withdrawal");
  });

  it("uses only short dashes", () => {
    for (const locale of LOCALES) {
      const mail = buildOrderConfirmationMail(ORDER, locale);
      expect(mail.text + mail.html + mail.subject).not.toMatch(LONG_DASH);
    }
  });
});

describe("buildWithdrawalReceiptMail", () => {
  it("confirms the withdrawal with date and time", () => {
    const mail = buildWithdrawalReceiptMail(
      { orderNumber: "0B5C1F0E", productLabel: "Design freischalten", receivedAt: new Date("2026-12-08T10:05:00Z") },
      "de",
    );
    expect(mail.subject).toContain("0B5C1F0E");
    expect(mail.text).toContain("Design freischalten");
    expect(mail.text).toContain("08.12.2026, 11:05");
    expect(mail.html.startsWith('<!doctype html><html lang="de">')).toBe(true);
    expect(mail.text).not.toContain("Grund");
  });

  it.each([
    ["not_working", "Grund: Funktioniert nicht / wurde nicht freigeschaltet"],
    ["no_parental_consent", "Grund: Ohne Zustimmung der Eltern gekauft (unter 18)"],
  ] as const)("names the chosen reason (%s)", (reason, line) => {
    const mail = buildWithdrawalReceiptMail(
      { orderNumber: "0B5C1F0E", productLabel: "x", receivedAt: new Date("2026-12-08T10:05:00Z"), reason },
      "de",
    );
    expect(mail.text).toContain(line);
    expect(mail.html).toContain(escapeHtml(line));
  });

  it("names the reason in the buyer's language", () => {
    const mail = buildWithdrawalReceiptMail(
      { orderNumber: "0B5C1F0E", productLabel: "x", receivedAt: new Date("2026-12-08T10:05:00Z"), reason: "not_working" },
      "en",
    );
    expect(mail.text).toContain("Reason: ");
    expect(mail.text).not.toContain("Grund");
  });
});

describe("buildPurchaseAdminMail", () => {
  it("asks to refund exactly this purchase when it had no effect", () => {
    const mail = buildPurchaseAdminMail({
      kind: "no_effect",
      purchaseId: "0b5c1f0e-6a43-4a35-9d3b-2f8f6f1d3c11",
      product: "theme",
      amountCents: 99,
      paymentIntentId: "pi_123",
    });
    expect(mail.text).toContain("Dieser Kauf hatte keine Wirkung - bitte DIESEN Kauf im Stripe-Dashboard erstatten");
    for (const part of ["0b5c1f0e-6a43-4a35-9d3b-2f8f6f1d3c11", productLabel("theme", "de"), "0,99 €", "pi_123"]) {
      expect(mail.text).toContain(part);
      expect(mail.html).toContain(escapeHtml(part));
    }
  });

  it("reports a withdrawal", () => {
    const mail = buildPurchaseAdminMail({
      kind: "withdrawal",
      purchaseId: "0b5c1f0e-6a43-4a35-9d3b-2f8f6f1d3c11",
      product: "paid_event",
      amountCents: null,
      paymentIntentId: null,
    });
    expect(mail.subject).toContain("Widerruf");
    expect(mail.text).toContain("0b5c1f0e-6a43-4a35-9d3b-2f8f6f1d3c11");
  });

  const WITHDRAWAL = {
    kind: "withdrawal",
    purchaseId: "0b5c1f0e-6a43-4a35-9d3b-2f8f6f1d3c11",
    product: "paid_event",
    amountCents: null,
    paymentIntentId: null,
  } as const;

  it.each([
    ["not_working", "⚠️ Grund: Funktioniert nicht / wurde nicht freigeschaltet - Erstattung prüfen (zuerst nachbessern möglich)"],
    ["no_parental_consent", "⚠️ Grund: Ohne Zustimmung der Eltern gekauft - Erstattung prüfen"],
  ] as const)("puts the %s reason in the first line", (reason, line) => {
    const mail = buildPurchaseAdminMail({ ...WITHDRAWAL, reason });
    expect(mail.text.split("\n")[0]).toBe(line);
    expect(mail.html).toContain(escapeHtml(line));
  });

  it("says that no reason was given (waiver usually applies)", () => {
    for (const reason of [undefined, null]) {
      const mail = buildPurchaseAdminMail({ ...WITHDRAWAL, reason });
      expect(mail.text.split("\n")[0]).toBe(
        "Kein Grund angegeben - Widerrufsrecht in der Regel erloschen (Verzicht beim Kauf)",
      );
    }
  });

  const NOT_DELIVERED = "⚠️ Leistung nicht erbracht - bitte erstatten";

  it("leads with 'service not delivered' instead of the waiver line when nothing was delivered", () => {
    const mail = buildPurchaseAdminMail({ ...WITHDRAWAL, notDelivered: true });
    expect(mail.text.split("\n")[0]).toBe(NOT_DELIVERED);
    expect(mail.html).toContain(escapeHtml(NOT_DELIVERED));
    expect(mail.text).not.toContain("Widerrufsrecht in der Regel erloschen");
    expect(mail.html).not.toContain("Widerrufsrecht in der Regel erloschen");
  });

  it("shows a chosen reason below the 'service not delivered' line", () => {
    const mail = buildPurchaseAdminMail({ ...WITHDRAWAL, notDelivered: true, reason: "not_working" });
    const lines = mail.text.split("\n");
    expect(lines[0]).toBe(NOT_DELIVERED);
    expect(lines[1]).toContain("⚠️ Grund: Funktioniert nicht");
  });

  it("keeps the waiver line when something was delivered", () => {
    const mail = buildPurchaseAdminMail({ ...WITHDRAWAL, notDelivered: false });
    expect(mail.text.split("\n")[0]).toContain("Widerrufsrecht in der Regel erloschen");
    expect(mail.text).not.toContain("Leistung nicht erbracht");
  });

  it("adds no reason line to the other kinds", () => {
    const mail = buildPurchaseAdminMail({ ...WITHDRAWAL, kind: "no_effect" });
    expect(mail.text).not.toContain("Grund");
  });

  it("reports an amount or currency that differs from the shop price", () => {
    const mail = buildPurchaseAdminMail({
      kind: "amount_mismatch",
      purchaseId: "0b5c1f0e-6a43-4a35-9d3b-2f8f6f1d3c11",
      product: "paid_event",
      amountCents: 350,
      paymentIntentId: "pi_123",
      currency: "usd",
      expectedCents: 299,
    });
    expect(mail.subject).toContain("Shop-Preis");
    expect(mail.text).toContain("weichen vom Preis im Shop ab - bitte im Stripe-Dashboard prüfen");
    for (const part of ["Betrag: 350 USD", "Währung: USD", "Shop-Preis: 2,99 €", "pi_123"]) {
      expect(mail.text).toContain(part);
    }
  });

  it("names no currency or shop price for the other kinds", () => {
    const mail = buildPurchaseAdminMail({
      kind: "no_effect",
      purchaseId: "0b5c1f0e-6a43-4a35-9d3b-2f8f6f1d3c11",
      product: "theme",
      amountCents: 99,
      paymentIntentId: "pi_123",
    });
    expect(mail.text).not.toContain("Währung");
    expect(mail.text).not.toContain("Shop-Preis");
  });
});

describe("buildNoEffectDigestMail", () => {
  const ROW = {
    purchaseId: "0b5c1f0e-6a43-4a35-9d3b-2f8f6f1d3c11",
    product: "no_badge" as const,
    amountCents: 199,
    currency: "eur",
    paymentIntentId: "pi_1",
    paidAt: new Date("2026-12-08T10:00:00Z"),
  };

  it("lists every purchase with id, product, amount, payment intent and paid date", () => {
    const mail = buildNoEffectDigestMail([ROW, { ...ROW, purchaseId: "p-2", paymentIntentId: null, paidAt: null }]);
    expect(mail.subject).toBe("Käufe ohne Wirkung - bitte erstatten (2)");
    expect(mail.text).toContain("bitte im Stripe-Dashboard erstatten");
    for (const part of [
      "Kauf-ID: 0b5c1f0e-6a43-4a35-9d3b-2f8f6f1d3c11",
      `Produkt: ${productLabel("no_badge", "de")}`,
      "Betrag: 1,99 €",
      "Payment Intent: pi_1",
      "Bezahlt am: 08.12.2026, 11:00",
      "Kauf-ID: p-2",
      "Payment Intent: unbekannt",
      "Bezahlt am: unbekannt",
    ]) {
      expect(mail.text).toContain(part);
    }
    expect(mail.html.startsWith('<!doctype html><html lang="de">')).toBe(true);
    expect(mail.html).toContain("pi_1");
  });

  it("uses only short dashes", () => {
    const mail = buildNoEffectDigestMail([ROW]);
    expect(mail.text + mail.html + mail.subject).not.toMatch(LONG_DASH);
  });
});

describe("legalAttachments", () => {
  it("attaches the German texts plus the translation", () => {
    const files = legalAttachments("en");
    expect(files.map((file) => file.filename)).toEqual(["AGB.html", "Widerrufsbelehrung.html", "Terms-en.html", "Withdrawal-en.html"]);
    expect(files.find((file) => file.filename === "AGB.html")?.content).toContain("§ 1");
    for (const file of files) {
      expect(file.content.trim()).not.toBe("");
      expect(file.contentType).toBe("text/html");
    }
  });

  it("attaches only the German texts for German", () => {
    expect(legalAttachments("de").map((file) => file.filename)).toEqual(["AGB.html", "Widerrufsbelehrung.html"]);
  });

  it.each(["terms", "withdrawal", "imprint", "privacy"] as const)(
    "renders %s exactly like react-dom/server (no react-dom/server on the server)",
    (document) => {
      for (const locale of LOCALES) {
        const component = LEGAL_CONTENT[document][locale];
        expect(staticMarkup(createElement(component))).toBe(renderToStaticMarkup(createElement(component)));
      }
    },
  );
});
