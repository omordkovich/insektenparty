import { G_LOGO_VIEWBOX, SPINNER_G, SPINNER_SPIKES } from "./logo-spinner";

// Drawing a QR code - the client-safe half (no `qrcode` import, so the
// library stays on the server; see qr.ts for building one). Round dots,
// rounded finder and alignment patterns and the GASTZILLA G in the middle
// (the code uses error correction H, which survives it).

export type QrCode = {
  /** Width and height in modules (without quiet zone). */
  count: number;
  /** Row by row, "1" = dark module. Sent instead of a finished path: a
   *  path of hundreds of circles would weigh down every event page. */
  modules: string;
  /** Centres [row, col] of the alignment patterns: drawn as solid rounded
   *  squares - broken into dots, scanners fail to find them. */
  alignments: [number, number][];
};

/** Quiet zone in modules around the code. Small, because the code always
 *  sits on a plain background with its own padding. */
export const QR_MARGIN = 2;

/** Fallback colours when a design colour can't be read. */
export const QR_INK = "#1c1c1e";
export const QR_PAPER = "#ffffff";

const DOT_RADIUS = 0.45;

export function qrViewBoxSize(count: number): number {
  return count + 2 * QR_MARGIN;
}

/** The G in the middle, in modules: odd (so it sits on the grid),
 *  about a quarter of the width - well within what level H recovers. */
export function qrLogoBox(count: number): { start: number; size: number } {
  let size = Math.floor(count * 0.27);
  if (size % 2 === 0) size -= 1;
  return { start: (count - size) / 2, size };
}

function isFinder(row: number, col: number, count: number): boolean {
  const near = (i: number) => i < 7;
  const far = (i: number) => i >= count - 7;
  return (near(row) && near(col)) || (near(row) && far(col)) || (far(row) && near(col));
}

// Keeps paths short: 14.05 instead of 14.049999999.
const num = (n: number) => String(Math.round(n * 100) / 100);

function roundedSquare(x: number, y: number, size: number, r: number): string {
  const side = size - 2 * r;
  return (
    `M${num(x + r)} ${num(y)}h${num(side)}a${r} ${r} 0 0 1 ${r} ${r}v${num(side)}` +
    `a${r} ${r} 0 0 1 -${r} ${r}h-${num(side)}a${r} ${r} 0 0 1 -${r} -${r}v-${num(side)}` +
    `a${r} ${r} 0 0 1 ${r} -${r}z`
  );
}

/** All dark modules as one path in viewBox units (fill-rule evenodd: the
 *  finder rings are a square with a square hole). */
export function qrDotsPath({ count, modules, alignments }: QrCode): string {
  const logo = qrLogoBox(count);
  const inLogo = (i: number) => i >= logo.start && i < logo.start + logo.size;
  const inAlignment = (row: number, col: number) =>
    alignments.some(([r, c]) => Math.abs(row - r) <= 2 && Math.abs(col - c) <= 2);
  let path = "";

  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (modules[row * count + col] !== "1" || isFinder(row, col, count) || inAlignment(row, col)) continue;
      if (inLogo(row) && inLogo(col)) continue;
      const x = col + QR_MARGIN;
      const y = row + QR_MARGIN + 0.5;
      path += `M${num(x + 0.5 - DOT_RADIUS)} ${num(y)}a${DOT_RADIUS} ${DOT_RADIUS} 0 1 0 ${DOT_RADIUS * 2} 0a${DOT_RADIUS} ${DOT_RADIUS} 0 1 0 -${DOT_RADIUS * 2} 0z`;
    }
  }

  // Finder patterns: a 7x7 ring and a 3x3 centre, both rounded.
  const corners = [
    [0, 0],
    [0, count - 7],
    [count - 7, 0],
  ];
  for (const [row, col] of corners) {
    const x = col + QR_MARGIN;
    const y = row + QR_MARGIN;
    path += roundedSquare(x, y, 7, 2) + roundedSquare(x + 1, y + 1, 5, 1.5) + roundedSquare(x + 2, y + 2, 3, 1);
  }
  // Alignment patterns: a 5x5 ring and the centre module - except one the
  // G covers anyway (the middle one from version 7 on).
  for (const [row, col] of alignments) {
    if (inLogo(row) && inLogo(col)) continue;
    const x = col - 2 + QR_MARGIN;
    const y = row - 2 + QR_MARGIN;
    path += roundedSquare(x, y, 5, 1.5) + roundedSquare(x + 1, y + 1, 3, 1) + roundedSquare(x + 2, y + 2, 1, 0.3);
  }
  return path;
}

/** Where the G goes, in viewBox units: the empty middle square, a little
 *  inset so it doesn't touch the dots around it. */
export function qrLogoRect(count: number): { x: number; y: number; size: number } {
  const { start, size } = qrLogoBox(count);
  const inset = 0.5;
  return { x: start + QR_MARGIN + inset, y: start + QR_MARGIN + inset, size: size - 2 * inset };
}

/** The G as SVG markup (a nested <svg> in the logo square), filled with
 *  `fill` - "currentColor" on the page, the design colour in the PNG. */
export function qrLogoMarkup(count: number, fill: string): string {
  const { x, y, size } = qrLogoRect(count);
  const paths = [SPINNER_G, ...SPINNER_SPIKES].map((d) => `<path d="${d}"/>`).join("");
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${G_LOGO_VIEWBOX}"><g fill="${fill}">${paths}</g></svg>`;
}

/** A standalone SVG document of the code with the G (for rasterising to
 *  PNG), by default dark on white; the event page passes its design
 *  colours. */
export function qrSvgMarkup(
  qr: QrCode,
  { pixels, color = QR_INK, background = QR_PAPER }: { pixels: number; color?: string; background?: string },
): string {
  const size = qrViewBoxSize(qr.count);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pixels}" height="${pixels}" viewBox="0 0 ${size} ${size}">` +
    `<rect width="${size}" height="${size}" fill="${background}"/>` +
    `<path fill="${color}" fill-rule="evenodd" d="${qrDotsPath(qr)}"/>` +
    `${qrLogoMarkup(qr.count, color)}</svg>`
  );
}

/** The design's colours for the QR code: the colour of its "Made with
 *  GASTZILLA" badge and headings (--leaf-dark) on its card colour
 *  (--surface-solid) - at least 5.4:1 in every design. Dark designs give a
 *  light-on-dark code.
 *  `read` is e.g. getComputedStyle(el).getPropertyValue. */
export function qrColors(read: (name: string) => string): { color: string; background: string } {
  return {
    color: read("--leaf-dark").trim() || QR_INK,
    background: read("--surface-solid").trim() || QR_PAPER,
  };
}

/** How long a downloaded PNG's blob URL stays valid. iOS Safari reads it
 *  only after the visitor confirms its "Download?" prompt. */
export const QR_BLOB_REVOKE_MS = 40_000;

/** "Teilen" in the QR dialog: the picture where the browser can share
 *  files (phones, most desktops - "save image" there also reaches the
 *  photo library), else the link via the share sheet, else our own
 *  platform list (ShareDialog). */
export function qrShareMethod({
  canShareFiles,
  canShareLink,
}: {
  canShareFiles: boolean;
  canShareLink: boolean;
}): "files" | "link" | "dialog" {
  if (canShareFiles) return "files";
  return canShareLink ? "link" : "dialog";
}

export function qrFileName(slug: string): string {
  return `gastzilla-qr-${slug}.png`;
}

/** Breaks the event title into at most `maxLines` lines of `maxWidth`
 *  (as `measure` counts it - canvas measureText in the browser). Words
 *  longer than a line are split; text beyond the last line ends in "…". */
export function wrapText(
  text: string,
  maxWidth: number,
  measure: (text: string) => number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  const pushWord = (word: string) => {
    const candidate = current ? `${current} ${word}` : word;
    if (measure(candidate) <= maxWidth) {
      current = candidate;
      return;
    }
    if (current) lines.push(current);
    current = "";
    // A word wider than a whole line: split it by characters.
    let rest = word;
    while (measure(rest) > maxWidth) {
      let cut = rest.length - 1;
      while (cut > 1 && measure(rest.slice(0, cut)) > maxWidth) cut--;
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    current = rest;
  };

  words.forEach(pushWord);
  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;

  // Too long: the last line takes the rest and ends in an ellipsis.
  let last = lines.slice(maxLines - 1).join(" ");
  while (last.length > 0 && measure(`${last}…`) > maxWidth) last = last.slice(0, -1);
  return [...lines.slice(0, maxLines - 1), `${last.trimEnd()}…`];
}

/** The event link as printed under the code: without "https://" - shorter
 *  and easier to type in when scanning fails. */
export function displayLink(url: string): string {
  return url.replace(/^https?:\/\//, "");
}

/** Breaks the printed link into lines of `maxWidth`, preferably after "/"
 *  or "-". Never shortens it: a link to type in has to be complete. */
export function wrapLink(link: string, maxWidth: number, measure: (text: string) => number): string[] {
  const parts = link.split(/(?<=[/-])/);
  const lines: string[] = [];
  let current = "";
  for (const part of parts) {
    if (measure(current + part) <= maxWidth) {
      current += part;
      continue;
    }
    if (current) lines.push(current);
    current = "";
    let rest = part;
    while (measure(rest) > maxWidth) {
      let cut = rest.length - 1;
      while (cut > 1 && measure(rest.slice(0, cut)) > maxWidth) cut--;
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    current = rest;
  }
  if (current) lines.push(current);
  return lines;
}
