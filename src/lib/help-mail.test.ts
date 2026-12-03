import { describe, expect, it } from "vitest";
import { HELP_EMAIL, helpMailCopyText, helpMailHref } from "./help-mail";

describe("help mail link", () => {
  it("goes to info@gastzilla.de", () => {
    expect(HELP_EMAIL).toBe("info@gastzilla.de");
  });

  it("encodes umlauts, cyrillic, line breaks and reserved characters", () => {
    const href = helpMailHref({
      subject: "GASTZILLA – Hilfe-Anfrage",
      text: "Grüße & Fragen?\nПривет #1",
      languageLine: "Sprache: de",
    });
    expect(href.startsWith("mailto:info@gastzilla.de?subject=")).toBe(true);
    const url = new URL(href);
    expect(url.searchParams.get("subject")).toBe("GASTZILLA – Hilfe-Anfrage");
    expect(url.searchParams.get("body")).toBe("Grüße & Fragen?\nПривет #1\n\nSprache: de");
  });

  it("uses %20, not +, for spaces (mail clients show + literally)", () => {
    expect(helpMailHref({ subject: "a b", text: "c d", languageLine: "x" })).not.toContain("+");
  });

  it("builds the copy text from subject and text", () => {
    expect(helpMailCopyText({ subject: "Betreff", text: "Hallo" })).toBe("Betreff\n\nHallo");
  });
});
