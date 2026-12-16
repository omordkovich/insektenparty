import { LOGO_PATH } from "@/lib/logo";

// Shapes for GastzillaSpinner, cut out of the real logo path (LOGO_PATH) so
// the spinner's G is exactly the header logo's G. Storyboard: the cross bar
// is drawn, then the G, then the four spikes pop out bottom to top - and
// everything runs backwards again. Timing lives in globals.css (.gz-spinner).

/** viewBox around the G and its spikes, with room for the spikes' pop. */
export const SPINNER_VIEWBOX = "-20 10 300 370";

/** Square viewBox tight around the G and its spikes (the design logos in
 *  theme-presets, the middle of the QR code). */
export const G_LOGO_VIEWBOX = "-53 20 359 359";

const SUBPATHS = LOGO_PATH.split(/(?=M )/).map((part) => part.trim());

function subpath(start: string): string {
  const found = SUBPATHS.find((part) => part.startsWith(start));
  if (!found) throw new Error(`logo-spinner: subpath "${start}" missing in LOGO_PATH`);
  return found;
}

/** The G including its cross bar (one closed outline). */
export const SPINNER_G = subpath("M 180.5 42.9");

/** The spikes in pop order: bottom first, top last. */
export const SPINNER_SPIKES = [
  subpath("M 38.5 238.7"),
  subpath("M 2 168.9"),
  subpath("M 51.1 86.8"),
  subpath("M 103.1 35.3"),
] as const;

/** Polygon that cuts the cross bar out of the G - its lower edge runs from
 *  the bar's lower-right corner to where the stem begins, so no stem shows
 *  while only the bar is drawn. */
export const SPINNER_BAR_CLIP = "190,150 275,150 275,221 243,223 179,240 176,262 140,262 140,198";

/** Centre line of the cross bar, drawn right to left (step 1). */
export const SPINNER_BAR_LINE = "M 268 194 L 140 228";

/** Centre line of the G in drawing order (step 2): from the bar down the
 *  stem, round the bottom, up the left side, over the top, into the
 *  top-right terminal. */
export const SPINNER_G_LINE =
  "M 209 222 C 207 286, 182 334, 138 335 C 96 336, 90 284, 92 236 " +
  "C 94 160, 128 76, 180 76 C 222 76, 230 108, 220 150";
