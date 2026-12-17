import { z } from "zod";
import { err } from "@/i18n/errors";
import type { FieldResult } from "@/lib/validation";

// "Schriften & Farben" of a paid event (events.style): fonts, sizes, the
// main color (headings + "made with GASTZILLA" badge) and the text color.
// Every field is optional - a missing one keeps the design's default.
// Applied only to the event page itself, never to dialogs (see
// [data-event-style] in globals.css and app/event/[slug]/page.tsx).

// All OFL, all with Latin + Cyrillic in next/font (see event-fonts.test.ts).
// "Wie im Design" (M PLUS Rounded 1c + Nunito) is the default, so neither
// is offered again; every entry should look clearly different.
export const FONT_KEYS = [
  "comfortaa",
  "montserrat",
  "oswald",
  "playfair",
  "cormorant",
  "oranienbaum",
  "caveat",
  "pacifico",
  "lobster",
  "greatvibes",
  "amatic",
  "wetpaint",
] as const;
export type FontKey = (typeof FONT_KEYS)[number];

// The Google Fonts family names - also shown in the font dropdowns.
export const FONT_LABELS: Record<FontKey, string> = {
  comfortaa: "Comfortaa",
  montserrat: "Montserrat",
  oswald: "Oswald",
  playfair: "Playfair Display",
  cormorant: "Cormorant Garamond",
  oranienbaum: "Oranienbaum",
  caveat: "Caveat",
  pacifico: "Pacifico",
  lobster: "Lobster",
  greatvibes: "Great Vibes",
  amatic: "Amatic SC",
  wetpaint: "Rubik Wet Paint",
};

// Which real faces a font has: bold = a 700 weight, italic = an italic
// style (checked against next/font's catalog in event-fonts.test.ts). The
// bold / italic checkboxes are greyed out where a face is missing.
export type FontFaces = { bold: boolean; italic: boolean };
export const FONT_FACES: Record<FontKey, FontFaces> = {
  comfortaa: { bold: true, italic: false },
  montserrat: { bold: true, italic: true },
  oswald: { bold: true, italic: false },
  playfair: { bold: true, italic: true },
  cormorant: { bold: true, italic: true },
  oranienbaum: { bold: false, italic: false },
  caveat: { bold: true, italic: false },
  pacifico: { bold: false, italic: false },
  lobster: { bold: false, italic: false },
  greatvibes: { bold: false, italic: false },
  amatic: { bold: true, italic: false },
  wetpaint: { bold: false, italic: false },
};
// "Wie im Design": M PLUS Rounded 1c has no italic; Nunito has one, but it
// is not loaded - HtmlShell would then preload it on every page of the site.
const DESIGN_FACES: FontFaces = { bold: true, italic: false };

// The CSS variable next/font sets for a font (see event-fonts.ts, HtmlShell).
export function fontCssVar(key: FontKey): string {
  return `--font-${key}`;
}

export type StyleRow = "heading" | "body" | "details";

// Font sizes in px as the invitation shows them on a computer screen
// (Hero: title, greeting, line above the title). Tablets and phones shrink
// them in the same proportion the design does. The body size scales all
// text of the page, hence its narrower range.
export const DESIGN_SIZE: Record<StyleRow, number> = { heading: 72, body: 20, details: 14 };
export const SIZE_OPTIONS: Record<StyleRow, readonly number[]> = {
  heading: [40, 48, 56, 64, 72, 80, 88, 96, 104],
  body: [16, 17, 18, 19, 20, 22, 24, 26],
  details: [10, 11, 12, 13, 14, 15, 16, 17, 18],
};

// The factor the page's CSS multiplies the design's sizes with.
export function sizeScale(row: StyleRow, px: number | undefined): number {
  return px ? Number((px / DESIGN_SIZE[row]).toFixed(4)) : 1;
}

function sizeSchema(row: StyleRow) {
  return z.number().refine((px) => SIZE_OPTIONS[row].includes(px));
}

const COLOR_PATTERN = /^#[0-9a-f]{6}$/;

const INVALID = err("invalidEventStyle");

const colorSchema = z
  .string()
  .transform((value) => value.toLowerCase())
  .refine((value) => COLOR_PATTERN.test(value));

const eventStyleSchema = z.strictObject({
  headingFont: z.enum(FONT_KEYS).optional(),
  headingSize: sizeSchema("heading").optional(),
  bodyFont: z.enum(FONT_KEYS).optional(),
  bodySize: sizeSchema("body").optional(),
  accentColor: colorSchema.optional(),
  textColor: colorSchema.optional(),
  // The line above the title plus date, time and place (Hero).
  detailsFont: z.enum(FONT_KEYS).optional(),
  detailsSize: sizeSchema("details").optional(),
  detailsColor: colorSchema.optional(),
  // Bold (700) and italic per row - only where the row's font has the face.
  headingBold: z.boolean().optional(),
  headingItalic: z.boolean().optional(),
  bodyBold: z.boolean().optional(),
  bodyItalic: z.boolean().optional(),
  detailsBold: z.boolean().optional(),
  detailsItalic: z.boolean().optional(),
});

export type EventStyle = z.infer<typeof eventStyleSchema>;

export function validateEventStyle(raw: unknown): FieldResult<EventStyle> {
  const result = eventStyleSchema.safeParse(raw);
  return result.success ? { ok: true, value: result.data } : { ok: false, error: INVALID };
}

// Inline style for the [data-event-style] wrapper; only fields that are set.
// --muted (most body text) follows the text color, a little lighter.
export function styleToCssVars(style: EventStyle): Record<string, string> {
  const vars: Record<string, string> = {};
  if (style.headingFont) vars["--event-heading-font"] = `var(${fontCssVar(style.headingFont)})`;
  if (style.bodyFont) vars["--event-body-font"] = `var(${fontCssVar(style.bodyFont)})`;
  if (style.detailsFont) vars["--event-details-font"] = `var(${fontCssVar(style.detailsFont)})`;
  if (style.headingSize) vars["--heading-scale"] = String(sizeScale("heading", style.headingSize));
  if (style.bodySize) vars["--body-scale"] = String(sizeScale("body", style.bodySize));
  if (style.detailsSize) vars["--details-scale"] = String(sizeScale("details", style.detailsSize));
  if (style.accentColor) vars["--leaf-dark"] = style.accentColor;
  if (style.textColor) {
    vars["--ink"] = style.textColor;
    vars["--muted"] = `color-mix(in srgb, ${style.textColor} 78%, var(--surface-solid))`;
  }
  return vars;
}

// The faces of the font a row actually shows. The line above the title and
// date, time, place fall back to the body font (see globals.css).
export function rowFaces(style: EventStyle, row: StyleRow): FontFaces {
  const font =
    row === "heading" ? style.headingFont : row === "body" ? style.bodyFont : (style.detailsFont ?? style.bodyFont);
  return font ? FONT_FACES[font] : DESIGN_FACES;
}

const FACE_SWITCHES = [
  ["heading", "headingBold", "headingItalic"],
  ["body", "bodyBold", "bodyItalic"],
  ["details", "detailsBold", "detailsItalic"],
] as const;

// Only the switches that are on and that the row's font can show - after a
// font change, a switch the new font has no face for goes.
export function withSupportedFaces(style: EventStyle): EventStyle {
  const result = { ...style };
  for (const [row, bold, italic] of FACE_SWITCHES) {
    const faces = rowFaces(style, row);
    if (!faces.bold || !result[bold]) delete result[bold];
    if (!faces.italic || !result[italic]) delete result[italic];
  }
  return result;
}

// Attributes for the [data-event-style] wrapper; globals.css turns them into
// font-weight / font-style per row.
export function styleToDataAttrs(style: EventStyle): Record<string, string> {
  const supported = withSupportedFaces(style);
  const attrs: Record<string, string> = {};
  for (const [row, bold, italic] of FACE_SWITCHES) {
    if (supported[bold]) attrs[`data-${row}-bold`] = "";
    if (supported[italic]) attrs[`data-${row}-italic`] = "";
  }
  return attrs;
}

// Every color the line above the title and date, time and place use.
export const DETAILS_COLOR_VARS = ["--ink", "--muted", "--leaf", "--leaf-dark", "--honey-dark"] as const;

// Inline style for the [data-event-details] elements (Hero): their own color
// replaces all of the design's colors there. Empty without a details color.
export function detailsCssVars(style: EventStyle): Record<string, string> {
  const color = style.detailsColor;
  return color ? Object.fromEntries(DETAILS_COLOR_VARS.map((name) => [name, color])) : {};
}

// A new design brings its own palette: the colors go, fonts and sizes stay.
export function withoutColors(style: EventStyle): EventStyle {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { accentColor, textColor, detailsColor, ...rest } = style;
  return rest;
}

function channels(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

// WCAG 2.x relative luminance.
function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

// Headings and the badge are large text: 3:1, on the page and on cards.
export function isReadableAccent(color: string, bgMid: string, surface: string): boolean {
  return contrastRatio(color, bgMid) >= 3 && contrastRatio(color, surface) >= 3;
}

// Body text sits on the cards: 4.5:1.
export function isReadableText(color: string, surface: string): boolean {
  return contrastRatio(color, surface) >= 4.5;
}

// h 0-360, s and v 0-1 (the color wheel: angle, radius, brightness slider).
export function hsvToHex(h: number, s: number, v: number): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return `#${[f(5), f(3), f(1)]
    .map((channel) => Math.round(channel * 255).toString(16).padStart(2, "0"))
    .join("")}`;
}

export function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const [r, g, b] = channels(hex).map((channel) => channel / 255);
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  let h = 0;
  if (delta > 0) {
    if (max === r) h = 60 * (((g - b) / delta) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }
  return { h: (h + 360) % 360, s: max === 0 ? 0 : delta / max, v: max };
}
