import { describe, expect, it } from "vitest";
import { err } from "@/i18n/errors";
import {
  contrastRatio,
  hexToHsv,
  hsvToHex,
  isReadableAccent,
  isReadableText,
  detailsCssVars,
  DESIGN_SIZE,
  rowFaces,
  SIZE_OPTIONS,
  styleToCssVars,
  styleToDataAttrs,
  validateEventStyle,
  withoutColors,
  withSupportedFaces,
} from "./event-style";

describe("validateEventStyle", () => {
  it("accepts an empty style", () => {
    expect(validateEventStyle({})).toEqual({ ok: true, value: {} });
  });

  it("accepts known fonts and sizes and lower-cases colors", () => {
    expect(validateEventStyle({ headingFont: "playfair", bodySize: 24, accentColor: "#1F5A34" })).toEqual({
      ok: true,
      value: { headingFont: "playfair", bodySize: 24, accentColor: "#1f5a34" },
    });
  });

  it.each([
    null,
    [],
    "x",
    { headingFont: "comic" },
    { headingSize: "xl" },
    { headingSize: 73 },
    { bodySize: 40 },
    { detailsSize: 30 },
    { accentColor: "red" },
    { accentColor: "#fff" },
    { textColor: "#12345g" },
    { foo: 1 },
  ])("rejects %j", (raw) => {
    expect(validateEventStyle(raw)).toEqual({ ok: false, error: err("invalidEventStyle") });
  });
});

describe("styleToCssVars", () => {
  it("maps only the fields that are set", () => {
    expect(styleToCssVars({ headingFont: "caveat", headingSize: 96, textColor: "#112233" })).toEqual({
      "--event-heading-font": "var(--font-caveat)",
      "--heading-scale": "1.3333",
      "--ink": "#112233",
      "--muted": "color-mix(in srgb, #112233 78%, var(--surface-solid))",
    });
  });

  it("maps body font, body size and the accent color", () => {
    expect(styleToCssVars({ bodyFont: "lobster", bodySize: 18, accentColor: "#c2185b" })).toEqual({
      "--event-body-font": "var(--font-lobster)",
      "--body-scale": "0.9",
      "--leaf-dark": "#c2185b",
    });
  });
});

describe("withoutColors", () => {
  it("drops both colors and keeps the rest", () => {
    expect(withoutColors({ bodyFont: "caveat", accentColor: "#123456", textColor: "#654321" })).toEqual({
      bodyFont: "caveat",
    });
  });
});

describe("contrast", () => {
  it("computes WCAG contrast ratios", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#ffffff", "#ffffff")).toBe(1);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });

  it("needs 4.5:1 for text", () => {
    expect(isReadableText("#777777", "#ffffff")).toBe(false);
    expect(isReadableText("#595959", "#ffffff")).toBe(true);
  });

  it("needs 3:1 against both backgrounds for the accent color", () => {
    expect(isReadableAccent("#c9f7fb", "#1a0d2e", "#2a1648")).toBe(true);
    expect(isReadableAccent("#000000", "#1a0d2e", "#2a1648")).toBe(false);
  });
});

describe("hsv", () => {
  it("converts hsv to hex", () => {
    expect(hsvToHex(0, 1, 1)).toBe("#ff0000");
    expect(hsvToHex(120, 1, 0.5)).toBe("#008000");
    expect(hsvToHex(0, 0, 1)).toBe("#ffffff");
  });

  it("round-trips a hex color", () => {
    const { h, s, v } = hexToHsv("#1f5a34");
    expect(hsvToHex(h, s, v)).toBe("#1f5a34");
  });
});

// Own category: the line above the title plus date, time and place.
describe("details (Überschrift oben, Datum, Uhrzeit, Ort)", () => {
  it("accepts a details font and a details color", () => {
    expect(validateEventStyle({ detailsFont: "oswald", detailsColor: "#AABBCC" })).toEqual({
      ok: true,
      value: { detailsFont: "oswald", detailsColor: "#aabbcc" },
    });
    expect(validateEventStyle({ detailsColor: "blue" }).ok).toBe(false);
  });

  it("puts the details font on the page wrapper", () => {
    expect(styleToCssVars({ detailsFont: "caveat" })).toEqual({ "--event-details-font": "var(--font-caveat)" });
  });

  it("recolors every color the details use, only when a details color is set", () => {
    expect(detailsCssVars({})).toEqual({});
    expect(detailsCssVars({ detailsColor: "#123456" })).toEqual({
      "--ink": "#123456",
      "--muted": "#123456",
      "--leaf": "#123456",
      "--leaf-dark": "#123456",
      "--honey-dark": "#123456",
    });
  });

  it("drops the details color with a new design and keeps the details font", () => {
    expect(withoutColors({ detailsFont: "oswald", detailsColor: "#123456" })).toEqual({ detailsFont: "oswald" });
  });
});

describe("details size", () => {
  it("accepts a size for the line above the title and date, time, place", () => {
    expect(validateEventStyle({ detailsSize: 18 })).toEqual({ ok: true, value: { detailsSize: 18 } });
    expect(validateEventStyle({ detailsSize: "huge" }).ok).toBe(false);
  });

  it("maps it to its own scale", () => {
    expect(styleToCssVars({ detailsSize: 16 })).toEqual({ "--details-scale": "1.1429" });
  });
});

// Sizes are px on a computer screen, each row with its own range around the
// design's own size (title 72, greeting 20, line above the title 14).
describe("size options", () => {
  it.each(["heading", "body", "details"] as const)("%s has room above and below the design size", (row) => {
    const options = SIZE_OPTIONS[row];
    expect(options).toContain(DESIGN_SIZE[row]);
    expect(options[0]).toBeLessThan(DESIGN_SIZE[row]);
    expect(options[options.length - 1]).toBeGreaterThan(DESIGN_SIZE[row]);
    expect([...options].sort((a, b) => a - b)).toEqual(options);
  });

  it("starts from what the invitation shows today", () => {
    expect(DESIGN_SIZE).toEqual({ heading: 72, body: 20, details: 14 });
  });
});

describe("bold and italic", () => {
  it("accepts the six switches", () => {
    const style = {
      headingFont: "playfair",
      headingBold: true,
      headingItalic: true,
      bodyBold: true,
      bodyItalic: false,
      detailsBold: true,
      detailsItalic: false,
    } as const;
    expect(validateEventStyle(style)).toEqual({ ok: true, value: style });
  });

  it("rejects anything but true or false", () => {
    expect(validateEventStyle({ headingBold: "yes" }).ok).toBe(false);
  });

  it("knows which faces a row's font has", () => {
    // Wie im Design: M PLUS Rounded 1c / Nunito - bold, no italic loaded.
    expect(rowFaces({}, "heading")).toEqual({ bold: true, italic: false });
    expect(rowFaces({ headingFont: "playfair" }, "heading")).toEqual({ bold: true, italic: true });
    expect(rowFaces({ bodyFont: "lobster" }, "body")).toEqual({ bold: false, italic: false });
    // Without its own font, the line above the title uses the body font.
    expect(rowFaces({ bodyFont: "lobster" }, "details")).toEqual({ bold: false, italic: false });
    expect(rowFaces({ bodyFont: "lobster", detailsFont: "montserrat" }, "details")).toEqual({
      bold: true,
      italic: true,
    });
  });

  it("drops a switch the chosen font cannot show", () => {
    expect(withSupportedFaces({ headingFont: "lobster", headingBold: true, headingItalic: true })).toEqual({
      headingFont: "lobster",
    });
    expect(withSupportedFaces({ headingBold: true, headingItalic: true })).toEqual({ headingBold: true });
    expect(withSupportedFaces({ bodyFont: "lobster", detailsBold: true })).toEqual({ bodyFont: "lobster" });
    expect(withSupportedFaces({ detailsFont: "oswald", detailsBold: true, bodyItalic: false })).toEqual({
      detailsFont: "oswald",
      detailsBold: true,
    });
  });

  it("marks the page wrapper for the CSS, supported switches only", () => {
    expect(
      styleToDataAttrs({ headingFont: "playfair", headingItalic: true, bodyBold: true, detailsFont: "lobster", detailsBold: true }),
    ).toEqual({ "data-heading-italic": "", "data-body-bold": "" });
    expect(styleToDataAttrs({})).toEqual({});
  });
});
