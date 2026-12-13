import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/config";
import { designsForOccasion } from "@/lib/designs";
import { occasionsFor } from "@/lib/occasions";

// Positioning (owner's decision 2026-12-13): every occasion page with
// matching designs says in its intro that the invitation gets a design that
// suits the occasion; the custom checkboxes are "your own questions".
const DESIGN_WORD = { de: /Design/, en: /design/, ru: /дизайн/i } as const;

describe.each(LOCALES)("occasion pages in %s", (locale) => {
  const withDesigns = occasionsFor(locale).filter((occasion) => designsForOccasion(occasion.id, locale).length > 0);

  it("covers almost every occasion with matching designs", () => {
    expect(withDesigns.length).toBeGreaterThanOrEqual(27);
  });

  it.each(withDesigns.map((occasion) => [occasion.id, occasion] as const))(
    "%s mentions a design that suits the occasion in its intro",
    (_id, occasion) => {
      expect(occasion.intro.join(" ")).toMatch(DESIGN_WORD[locale]);
    },
  );

  it("never calls the custom questions 'checkboxes'", () => {
    const text = JSON.stringify(occasionsFor(locale));
    expect(text).not.toMatch(/Checkbox|checkbox|флажк/);
  });
});
