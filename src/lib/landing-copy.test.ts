import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/config";
import { MESSAGES } from "@/i18n/messages";
import { comparisonFor } from "@/lib/comparison";
import { faqEntries, FAQ_IDS } from "@/lib/faq";
import { siteStructuredData } from "@/lib/structured-data";

// Start page positioning (owner's decision 2026-12-13): a guest list that is
// beautiful and suits the occasion, simple instead of cluttered, with the
// host's own questions - and why that beats the alternatives.
const BENEFITS = ["Design", "Simple", "Questions", "Share"] as const;
const WHY_ROWS = ["Chat", "Planner", "Cards", "Us"] as const;

describe.each(LOCALES)("start page copy in %s", (locale) => {
  const home = MESSAGES[locale].home as Record<string, string>;

  it("has the four benefits, design first", () => {
    for (const key of BENEFITS) {
      expect(home[`benefit${key}Title`]?.trim()).toBeTruthy();
      expect(home[`benefit${key}Text`]?.trim()).toBeTruthy();
    }
  });

  it("has the 'why GASTZILLA' comparison with a link to the full comparison", () => {
    expect(home.whyTitle?.trim()).toBeTruthy();
    expect(home.whyLink?.trim()).toBeTruthy();
    for (const row of WHY_ROWS) {
      expect(home[`why${row}Title`]?.trim()).toBeTruthy();
      expect(home[`why${row}Text`]?.trim()).toBeTruthy();
    }
  });

  it("describes the custom checkboxes as the host's own questions, not as 'paid / by car'", () => {
    const faq = faqEntries(locale)[FAQ_IDS.indexOf("guest-checkboxes")];
    const features = JSON.stringify(siteStructuredData(locale));
    const comparison = JSON.stringify(comparisonFor(locale).options);
    for (const text of [faq.question, faq.answer, features, comparison]) {
      expect(text).not.toMatch(/mit dem Auto|by car|на машине/);
    }
    expect(faq.question).toMatch(/Fragen|questions|вопросы/);
  });
});
