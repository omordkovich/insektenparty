import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/config";
import { MESSAGES } from "@/i18n/messages";
import { formatPrice, PAYMENT_METHODS, paymentMethodsText, vatNoteKey } from "@/lib/products";

describe("formatPrice", () => {
  it("writes euros per language", () => {
    expect(formatPrice(299, "de")).toBe("2,99 €");
    expect(formatPrice(99, "en")).toBe("€0.99");
  });
});

describe("vatNoteKey", () => {
  it("names the included VAT, or no VAT for a small business", () => {
    expect(vatNoteKey(false)).toBe("vatIncluded");
    expect(vatNoteKey(true)).toBe("vatSmallBusiness");
  });

  it("follows LEGAL_INFO by default", async () => {
    const { LEGAL_INFO } = await import("@/lib/legal-info");
    expect(vatNoteKey()).toBe(LEGAL_INFO.smallBusiness ? "vatSmallBusiness" : "vatIncluded");
  });
});

describe("payment methods", () => {
  it("are the ones switched on in Stripe: card, Apple Pay, Google Pay (no PayPal yet)", () => {
    expect(PAYMENT_METHODS).toEqual(["card", "apple_pay", "google_pay"]);
  });

  it("read naturally in every language", () => {
    expect(paymentMethodsText("de")).toBe("Karte (Visa, Mastercard, American Express), Apple Pay oder Google Pay");
    expect(paymentMethodsText("en")).toBe("card (Visa, Mastercard, American Express), Apple Pay or Google Pay");
    expect(paymentMethodsText("ru")).toBe("картой (Visa, Mastercard, American Express), Apple Pay или Google Pay");
  });

  it.each(LOCALES)("have the dialog line and the footer label in %s", (locale) => {
    expect(MESSAGES[locale].eventDialog.payWith).toContain("{methods}");
    expect(MESSAGES[locale].legal.paymentMethods.trim()).not.toBe("");
  });
});
