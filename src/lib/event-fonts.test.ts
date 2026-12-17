import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { FONT_FACES, FONT_KEYS, FONT_LABELS } from "./event-style";

// next/font's own catalog of Google fonts (family -> subsets, weights).
const require = createRequire(import.meta.url);
const fontData = require("next/dist/compiled/@next/font/dist/google/font-data.json") as Record<
  string,
  { subsets: string[]; weights: string[]; styles: string[] }
>;

// Event pages are German, English or Russian: every font the host can pick
// must have Cyrillic letters (Fredoka lacked them, which is why it went).
describe("event fonts", () => {
  it.each(FONT_KEYS)("%s exists in next/font with Latin and Cyrillic", (key) => {
    const font = fontData[FONT_LABELS[key]];
    expect(font, FONT_LABELS[key]).toBeDefined();
    expect(font.subsets).toEqual(expect.arrayContaining(["latin", "cyrillic"]));
  });

  // The bold / italic checkboxes are greyed out exactly where Google has no
  // such face - the browser would otherwise fake one.
  it.each(FONT_KEYS)("%s: bold and italic match the real faces", (key) => {
    const font = fontData[FONT_LABELS[key]];
    expect(FONT_FACES[key]).toEqual({
      bold: font.weights.includes("700"),
      italic: font.styles.includes("italic"),
    });
  });

  it("offers 12 fonts", () => {
    expect(FONT_KEYS).toHaveLength(12);
  });

  // M PLUS Rounded 1c and Nunito are what "Wie im Design" already shows,
  // and Rubik looked like Montserrat - each choice should look different.
  it("does not offer the design's own fonts or near duplicates", () => {
    const labels = Object.values(FONT_LABELS);
    expect(labels).not.toContain("M PLUS Rounded 1c");
    expect(labels).not.toContain("Nunito");
    expect(labels).not.toContain("Rubik");
  });

  it("offers themed fonts for Halloween, Christmas and a dark look", () => {
    expect(Object.values(FONT_LABELS)).toEqual(
      expect.arrayContaining(["Rubik Wet Paint", "Lobster", "Oranienbaum"]),
    );
  });
});

// The dropdown shows what a font is for ("Halloween", "Elegant"), not its
// family name - in the language of the page.
describe("font names in the dropdown", () => {
  const locales = ["de", "en", "ru"] as const;
  it.each(locales)("%s names every font, each one differently", (locale) => {
    const messages = JSON.parse(readFileSync(`messages/${locale}.json`, "utf8")) as {
      eventDialog: { fontNames?: Record<string, string> };
    };
    const names = messages.eventDialog.fontNames ?? {};
    for (const key of FONT_KEYS) expect(names[key], key).toMatch(/\S/);
    const shown = FONT_KEYS.map((key) => names[key]);
    expect(new Set(shown).size).toBe(FONT_KEYS.length);
    for (const key of FONT_KEYS) expect(names[key], key).not.toBe(FONT_LABELS[key]);
  });
});

// M PLUS Rounded 1c ships ~500 Japanese unicode-range slices. With next/font's
// default preload every page would download all of them (~4 MB) whether a
// glyph is used or not; without preload the browser fetches only used slices.
describe("site font M PLUS Rounded 1c", () => {
  it("is not preloaded", () => {
    const shell = readFileSync(new URL("../components/HtmlShell.tsx", import.meta.url), "utf8");
    const config = /M_PLUS_Rounded_1c\(\{([\s\S]*?)}\)/.exec(shell)?.[1] ?? "";
    expect(config).toMatch(/preload:\s*false/);
  });
});
