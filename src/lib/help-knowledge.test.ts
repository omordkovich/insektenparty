import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/config";
import { faqEntries } from "./faq";
import { catalogTopics, helpTopics, knowledgeBaseText } from "./help-knowledge";
import { formatPrice, paymentMethodsText, PRODUCTS } from "./products";

describe("help knowledge base", () => {
  it("has the same topic ids in the same order in every language", () => {
    const ids = helpTopics("de").map((t) => t.id);
    for (const locale of LOCALES) expect(helpTopics(locale).map((t) => t.id)).toEqual(ids);
  });

  it("has unique topic ids", () => {
    const ids = helpTopics("de").map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has no empty question or answer", () => {
    for (const locale of LOCALES) {
      for (const t of helpTopics(locale)) {
        expect(t.question.trim()).not.toBe("");
        expect(t.answer.trim()).not.toBe("");
      }
    }
  });

  it("shows 6 to 8 catalog questions with the same ids in every language", () => {
    const ids = catalogTopics("de").map((t) => t.id);
    expect(ids.length).toBeGreaterThanOrEqual(6);
    expect(ids.length).toBeLessThanOrEqual(8);
    for (const locale of LOCALES) expect(catalogTopics(locale).map((t) => t.id)).toEqual(ids);
  });

  it("starts with the start-page FAQ, unchanged", () => {
    for (const locale of LOCALES) {
      const faq = faqEntries(locale);
      const start = helpTopics(locale)
        .slice(0, faq.length)
        .map(({ question, answer }) => ({ question, answer }));
      expect(start).toEqual(faq);
    }
  });

  it("states prices from the product catalog", () => {
    expect(knowledgeBaseText("de")).toContain(formatPrice(PRODUCTS.paid_event.priceCents, "de"));
    expect(knowledgeBaseText("en")).toContain(formatPrice(PRODUCTS.theme.priceCents, "en"));
    expect(knowledgeBaseText("ru")).toContain(formatPrice(PRODUCTS.no_badge.priceCents, "ru"));
  });

  it.each(LOCALES)("explains the payment methods right after the prices in %s", (locale) => {
    const ids = helpTopics(locale).map((topic) => topic.id);
    expect(ids.indexOf("payment-methods")).toBe(ids.indexOf("buy-extras") + 1);
    const topic = helpTopics(locale).find((item) => item.id === "payment-methods");
    expect(topic?.answer).toContain(paymentMethodsText(locale));
    expect(topic?.answer).toContain("Stripe");
  });

  it.each(LOCALES)("never says PayPal is missing while it is switched on, in %s", (locale) => {
    const topic = helpTopics(locale).find((item) => item.id === "payment-methods");
    const withoutList = topic?.answer.replace(paymentMethodsText(locale), "") ?? "";
    expect(withoutList).not.toContain("PayPal");
  });

  it("knowledge base text contains only the requested language", () => {
    expect(knowledgeBaseText("en")).not.toContain(helpTopics("de")[0].question);
    expect(knowledgeBaseText("en")).toContain(helpTopics("en")[0].question);
  });
});
