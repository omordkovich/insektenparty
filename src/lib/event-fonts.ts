import {
  Amatic_SC,
  Caveat,
  Comfortaa,
  Cormorant_Garamond,
  Great_Vibes,
  Montserrat,
  Oswald,
  Lobster,
  Oranienbaum,
  Pacifico,
  Playfair_Display,
  Rubik_Wet_Paint,
} from "next/font/google";

// The fonts a host can pick under "Schriften & Farben" (lib/event-style.ts),
// "Wie im Design" means M PLUS Rounded 1c and Nunito, which every page
// loads anyway (HtmlShell).
// Used by event pages only. next/font downloads them at build time and
// serves them from our own server - no request to Google at runtime.
// preload: false - the browser fetches a font file only once text on the
// page actually uses it, so an event page loads just its chosen fonts.
// Each variable is named after its FontKey: --font-<key> (fontCssVar).

const comfortaa = Comfortaa({ variable: "--font-comfortaa", preload: false, display: "swap" });
// The three with a real italic load it too (FONT_FACES); like every face
// here, the file is only fetched once the page uses it.
const montserrat = Montserrat({ variable: "--font-montserrat", style: ["normal", "italic"], preload: false, display: "swap" });
const oswald = Oswald({ variable: "--font-oswald", preload: false, display: "swap" });
const playfair = Playfair_Display({ variable: "--font-playfair", style: ["normal", "italic"], preload: false, display: "swap" });
const cormorant = Cormorant_Garamond({ variable: "--font-cormorant", style: ["normal", "italic"], preload: false, display: "swap" });
const caveat = Caveat({ variable: "--font-caveat", preload: false, display: "swap" });
const pacifico = Pacifico({ variable: "--font-pacifico", weight: "400", preload: false, display: "swap" });
const greatVibes = Great_Vibes({ variable: "--font-greatvibes", weight: "400", preload: false, display: "swap" });
const oranienbaum = Oranienbaum({ variable: "--font-oranienbaum", weight: "400", preload: false, display: "swap" });
const lobster = Lobster({ variable: "--font-lobster", weight: "400", preload: false, display: "swap" });
const wetpaint = Rubik_Wet_Paint({ variable: "--font-wetpaint", weight: "400", preload: false, display: "swap" });
const amatic = Amatic_SC({ variable: "--font-amatic", weight: ["400", "700"], preload: false, display: "swap" });

// For the [data-event-style] wrapper: declares all twelve font variables there.
export const EVENT_FONT_VARIABLES = [
  comfortaa,
  montserrat,
  oswald,
  playfair,
  cormorant,
  oranienbaum,
  caveat,
  pacifico,
  lobster,
  greatVibes,
  amatic,
  wetpaint,
]
  .map((font) => font.variable)
  .join(" ");
