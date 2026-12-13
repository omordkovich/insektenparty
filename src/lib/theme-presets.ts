import type { Locale } from "@/i18n/config";
import type { EventConfig } from "@/lib/event-config";
import { SPINNER_G, SPINNER_SPIKES } from "@/lib/logo-spinner";

export type ThemeKey =
  | "natur"
  | "ballons"
  | "foam"
  | "halloweenclay"
  | "halloweengraveyard"
  | "halloweenkids"
  | "christmaskids"
  | "christmassnow"
  | "artdeco"
  | "disco"
  | "hippie"
  | "newyear"
  | "birthdaypresents"
  | "birthdayprincess"
  | "penandpaper"
  | "magic"
  | "pirates"
  | "pirateskids"
  | "teddy"
  | "cinema"
  | "tarot"
  | "karnaval"
  | "pride"
  | "dinosaurier"
  | "weltall"
  | "einschulung"
  | "ninja"
  | "fussball"
  | "toycars"
  | "hochzeit"
  | "brettspiele"
  | "bowling"
  | "hawaii"
  | "gaming"
  | "kerzenweiss"
  | "kerzenschwarz"
  | "pferde"
  | "schwarz"
  | "weiss"
  | "gruen"
  | "blau"
  | "rot"
  | "gelb"
  | "orange"
  | "pink";

// Order here drives the theme-picker order in EventDialog (THEME_KEYS is
// derived from Object.keys(THEME_LABELS)).
export const THEME_LABELS: Record<ThemeKey, string> = {
  weiss: "Weiß",
  schwarz: "Schwarz",
  gruen: "Grün",
  blau: "Blau",
  rot: "Rot",
  pink: "Pink",
  orange: "Orange",
  gelb: "Gelb",
  ballons: "Ballons",
  foam: "Schaumparty",
  halloweenclay: "Halloween-Knete",
  halloweengraveyard: "Halloween-Friedhof",
  halloweenkids: "Halloween für Kinder",
  christmaskids: "Weihnachten für Kinder",
  christmassnow: "Weihnachtsschnee",
  artdeco: "Art déco",
  disco: "Disco",
  hippie: "Hippie",
  newyear: "Silvester",
  birthdaypresents: "Geburtstagsgeschenke",
  birthdayprincess: "Prinzessin",
  penandpaper: "Rollenspiel",
  magic: "Zauberei",
  pirates: "Piraten",
  pirateskids: "Piraten für Kinder",
  teddy: "Teddybär",
  cinema: "Kino",
  tarot: "Tarot",
  karnaval: "Karneval",
  pride: "Pride",
  dinosaurier: "Dinosaurier",
  weltall: "Weltall",
  einschulung: "Einschulung",
  ninja: "Ninja",
  fussball: "Fußball",
  toycars: "Spielzeugautos",
  hochzeit: "Hochzeit",
  brettspiele: "Brettspiele",
  bowling: "Bowling",
  hawaii: "Hawaii",
  gaming: "Gaming",
  kerzenweiss: "Blumen und Kerzen (Weiß)",
  kerzenschwarz: "Blumen und Kerzen (Schwarz)",
  pferde: "Pferde",
  natur: "Natur",
};

// English names for the themes whose label is German; all others are the
// same in every language.
const THEME_LABELS_EN: Partial<Record<ThemeKey, string>> = {
  weiss: "White",
  schwarz: "Black",
  gruen: "Green",
  blau: "Blue",
  rot: "Red",
  gelb: "Yellow",
  ballons: "Balloons",
  karnaval: "Carnival",
  dinosaurier: "Dinosaurs",
  weltall: "Space",
  einschulung: "First day of school",
  fussball: "Football",
  hochzeit: "Wedding",
  brettspiele: "Board games",
  natur: "Nature",
  foam: "Foam",
  halloweenclay: "Halloween Clay",
  halloweengraveyard: "Halloween Graveyard",
  halloweenkids: "Halloween Kids",
  christmaskids: "Christmas Kids",
  christmassnow: "Christmas Snow",
  artdeco: "Art Deco",
  newyear: "New Year",
  birthdaypresents: "Birthday Presents",
  birthdayprincess: "Birthday Princess",
  penandpaper: "Pen & Paper",
  magic: "Magic",
  pirates: "Pirates",
  pirateskids: "Pirates Kids",
  teddy: "Teddy",
  cinema: "Cinema",
  toycars: "Toy Cars",
  kerzenweiss: "Flowers and candles (white)",
  kerzenschwarz: "Flowers and candles (black)",
  pferde: "Horses",
};

const THEME_LABELS_RU: Record<ThemeKey, string> = {
  weiss: "Белый",
  schwarz: "Чёрный",
  gruen: "Зелёный",
  blau: "Синий",
  rot: "Красный",
  pink: "Розовый",
  orange: "Оранжевый",
  gelb: "Жёлтый",
  ballons: "Воздушные шары",
  foam: "Пенная вечеринка",
  halloweenclay: "Пластилиновый Хеллоуин",
  halloweengraveyard: "Хеллоуин на кладбище",
  halloweenkids: "Хеллоуин для детей",
  christmaskids: "Рождество для детей",
  christmassnow: "Рождественский снег",
  artdeco: "Ар-деко",
  disco: "Диско",
  hippie: "Хиппи",
  newyear: "Новый год",
  birthdaypresents: "Подарки",
  birthdayprincess: "Принцесса",
  penandpaper: "Ролевые игры",
  magic: "Магия",
  pirates: "Пираты",
  pirateskids: "Пираты для детей",
  teddy: "Мишка",
  cinema: "Кино",
  tarot: "Таро",
  karnaval: "Карнавал",
  pride: "Прайд",
  dinosaurier: "Динозавры",
  weltall: "Космос",
  einschulung: "Первый день в школе",
  ninja: "Ниндзя",
  fussball: "Футбол",
  toycars: "Машинки",
  hochzeit: "Свадьба",
  brettspiele: "Настольные игры",
  bowling: "Боулинг",
  hawaii: "Гавайи",
  gaming: "Видеоигры",
  kerzenweiss: "Цветы и свечи (белый)",
  kerzenschwarz: "Цветы и свечи (чёрный)",
  pferde: "Лошади",
  natur: "Природа",
};

// Theme names per language; a name missing there is the German one.
const THEME_LABELS_BY_LOCALE: Record<Locale, Partial<Record<ThemeKey, string>>> = {
  de: THEME_LABELS,
  en: THEME_LABELS_EN,
  ru: THEME_LABELS_RU,
};

export function themeLabel(theme: ThemeKey, locale: Locale): string {
  return THEME_LABELS_BY_LOCALE[locale][theme] ?? THEME_LABELS[theme];
}

// Soft hyphens for the long compound words in design names, on the design
// cards of the event dialog only: the browser's hyphenation isn't
// available everywhere, and the global overflow-wrap: anywhere would
// otherwise break mid-syllable ("Geburtstagsgesche-nke").
const CARD_WORD_BREAKS: Record<string, string> = {
  Geburtstagsgeschenke: "Geburtstags\u00ADgeschenke",
  Weihnachtsschnee: "Weihnachts\u00ADschnee",
  Schaumparty: "Schaum\u00ADparty",
  Spielzeugautos: "Spielzeug\u00ADautos",
  // Non-ASCII words as quoted keys, not as bare identifiers.
  "Рождественский": "Рождест\u00ADвенский",
  "Пластилиновый": "Пласти\u00ADлиновый",
};

/** Design name for the narrow design cards, with soft hyphens. */
export function themeCardLabel(theme: ThemeKey, locale: Locale): string {
  return themeLabel(theme, locale)
    .split(" ")
    .map((word) => CARD_WORD_BREAKS[word] ?? word)
    .join(" ");
}


// Maps to the CSS theme classes defined in globals.css.
export const THEME_CLASS_NAMES: Record<ThemeKey, string> = {
  weiss: "event-theme-weiss",
  schwarz: "event-theme-schwarz",
  gruen: "event-theme-gruen",
  blau: "event-theme-blau",
  rot: "event-theme-rot",
  pink: "event-theme-pink",
  orange: "event-theme-orange",
  gelb: "event-theme-gelb",
  ballons: "event-theme-ballons",
  foam: "event-theme-foam",
  halloweenclay: "event-theme-halloweenclay",
  halloweengraveyard: "event-theme-halloweengraveyard",
  halloweenkids: "event-theme-halloweenkids",
  christmaskids: "event-theme-christmaskids",
  christmassnow: "event-theme-christmassnow",
  artdeco: "event-theme-artdeco",
  disco: "event-theme-disco",
  hippie: "event-theme-hippie",
  newyear: "event-theme-newyear",
  birthdaypresents: "event-theme-birthdaypresents",
  birthdayprincess: "event-theme-birthdayprincess",
  penandpaper: "event-theme-penandpaper",
  magic: "event-theme-magic",
  pirates: "event-theme-pirates",
  pirateskids: "event-theme-pirateskids",
  teddy: "event-theme-teddy",
  cinema: "event-theme-cinema",
  tarot: "event-theme-tarot",
  karnaval: "event-theme-karnaval",
  pride: "event-theme-pride",
  dinosaurier: "event-theme-dinosaurier",
  weltall: "event-theme-weltall",
  einschulung: "event-theme-einschulung",
  ninja: "event-theme-ninja",
  fussball: "event-theme-fussball",
  toycars: "event-theme-toycars",
  hochzeit: "event-theme-hochzeit",
  brettspiele: "event-theme-brettspiele",
  bowling: "event-theme-bowling",
  hawaii: "event-theme-hawaii",
  gaming: "event-theme-gaming",
  kerzenweiss: "event-theme-kerzenweiss",
  kerzenschwarz: "event-theme-kerzenschwarz",
  pferde: "event-theme-pferde",
  natur: "event-theme",
};

// Logos of the colour designs (weiss ... gelb): the logo's G with its four
// spikes (the same shapes as the loading spinner, cut out of the real logo
// path) as an SVG in the design's --leaf-dark - the colour of "Made with
// GASTZILLA" on its event page. A data URL, so it works wherever a logo
// URL goes (next/image passes data: through, next/og draws SVG). The
// viewBox is square around the G, so it sits centred in square slots.
// On neutral pages the light G's would vanish - there the G sits on a
// tile in the design's colours (ThemeLogo, themeOgImage).
// A new colour design only needs its two colours here.
type ColorDesign = "weiss" | "schwarz" | "gruen" | "blau" | "rot" | "pink" | "orange" | "gelb";

/** [--leaf-dark, --bg-top] of .event-theme-<key> in globals.css. */
const COLOR_DESIGN_COLORS: Record<ColorDesign, readonly [string, string]> = {
  weiss: ["#1c1c1e", "#ffffff"],
  schwarz: ["#e5e5ea", "#1c1c1e"],
  gruen: ["#a7f3d0", "#0f3a26"],
  blau: ["#bfdbfe", "#0d2a5c"],
  rot: ["#fecaca", "#4a0e0e"],
  pink: ["#831843", "#fff0f7"],
  orange: ["#fed7aa", "#ea580c"],
  gelb: ["#422006", "#fde047"],
};

const G_LOGO_VIEWBOX = "-53 20 359 359";
// Tile version: the same G with a margin on a rounded square.
const G_TILE_VIEWBOX = "-107 -34 467 467";
const G_LOGO_PATHS = [SPINNER_G, ...SPINNER_SPIKES].map((d) => `<path d="${d}"/>`).join("");

function gLogo(color: string, tile?: string): string {
  const background = tile ? `<rect x="-107" y="-34" width="467" height="467" rx="90" fill="${tile}"/>` : "";
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${tile ? G_TILE_VIEWBOX : G_LOGO_VIEWBOX}" width="512" height="512">` +
    `${background}<g fill="${color}">${G_LOGO_PATHS}</g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function isColorDesign(theme: ThemeKey): theme is ColorDesign {
  return theme in COLOR_DESIGN_COLORS;
}

export const THEME_ASSETS: Record<ThemeKey, EventConfig["assets"]> = {
  weiss: { logo: gLogo(COLOR_DESIGN_COLORS.weiss[0]) },
  schwarz: { logo: gLogo(COLOR_DESIGN_COLORS.schwarz[0]) },
  gruen: { logo: gLogo(COLOR_DESIGN_COLORS.gruen[0]) },
  blau: { logo: gLogo(COLOR_DESIGN_COLORS.blau[0]) },
  rot: { logo: gLogo(COLOR_DESIGN_COLORS.rot[0]) },
  pink: { logo: gLogo(COLOR_DESIGN_COLORS.pink[0]) },
  orange: { logo: gLogo(COLOR_DESIGN_COLORS.orange[0]) },
  gelb: { logo: gLogo(COLOR_DESIGN_COLORS.gelb[0]) },
  ballons: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1790013301/logo_ballons.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793820223/baloons-left.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793820225/baloons-right.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1789741690/accent-1.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1789741691/accent-2.webp",
  },
  foam: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793648356/foam_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793693760/foam_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793693761/foam_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793648360/foam_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793648361/foam_accent_r.webp",
  },
  halloweenclay: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793699235/halloweenclay_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793695186/halloweenclay_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793695187/halloweenclay_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793699236/halloweenclay_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793699238/halloweenclay_accent_r.webp",
  },
  halloweengraveyard: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793699058/halloweengraveyard_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793696198/halloweengraveyard_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793696199/halloweengraveyard_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793698871/halloweengraveyard_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793698873/halloweengraveyard_accent_r.webp",
  },
  halloweenkids: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793700790/halloweenkids_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793700791/halloweenkids_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793700792/halloweenkids_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793700793/halloweenkids_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793700794/halloweenkids_accent_r.webp",
  },
  christmaskids: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793701693/christmaskids_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793701694/christmaskids_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793701696/christmaskids_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793701696/christmaskids_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793701697/christmaskids_accent_r.webp",
  },
  christmassnow: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793703382/christmassnow_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793703383/christmassnow_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793703384/christmassnow_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793703385/christmassnow_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793703386/christmassnow_accent_r.webp",
  },
  artdeco: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793704033/artdeco_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793704034/artdeco_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793704036/artdeco_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793704036/artdeco_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793704037/artdeco_accent_r.webp",
  },
  disco: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793705250/disco_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793705251/disco_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793705252/disco_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793705253/disco_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793705254/disco_accent_r.webp",
  },
  hippie: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793705862/hippie_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793705863/hippie_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793705864/hippie_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793705865/hippie_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793705866/hippie_accent_r.webp",
  },
  newyear: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793706939/newyear_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793706941/newyear_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793706943/newyear_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793706944/newyear_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793706945/newyear_accent_r.webp",
  },
  birthdaypresents: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793708373/birthdaypresents_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793708375/birthdaypresents_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793708376/birthdaypresents_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793709089/birthdaypresents_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793709091/birthdaypresents_accent_r.webp",
  },
  birthdayprincess: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793717699/birthdayprincess_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793717700/birthdayprincess_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793717701/birthdayprincess_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793717702/birthdayprincess_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793717703/birthdayprincess_accent_r.webp",
  },
  penandpaper: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793709718/penandpaper_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793709719/penandpaper_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793709720/penandpaper_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793709721/penandpaper_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793709722/penandpaper_accent_r.webp",
  },
  magic: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793736446/magic_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793736447/magic_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793736448/magic_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793736449/magic_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793736450/magic_accent_r.webp",
  },
  pirates: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793738281/pirates_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793738282/pirates_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793738283/pirates_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793738284/pirates_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793738285/pirates_accent_r.webp",
  },
  pirateskids: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793785479/pirateskids_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793785480/pirateskids_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793785481/pirateskids_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793785482/pirateskids_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793785483/pirateskids_accent_r.webp",
  },
  teddy: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793738286/teddy_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793738287/teddy_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793738288/teddy_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793738289/teddy_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793738290/teddy_accent_r.webp",
  },
  cinema: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793786535/cinema_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793786165/cinema_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793786167/cinema_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793786168/cinema_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793786169/cinema_accent_r.webp",
  },
  tarot: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793800361/tarot_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793800362/tarot_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793800363/tarot_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793800364/tarot_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793800365/tarot_accent_r.webp",
  },
  karnaval: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793818297/karnaval_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793818298/karnaval_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793818300/karnaval_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793818302/karnaval_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793818303/karnaval_accent_r.webp",
  },
  pride: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793869242/pride_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793868193/pride_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793868194/pride_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793868195/pride_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793868196/pride_accent_r.webp",
  },
  dinosaurier: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793871957/dinosaurier_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793871958/dinosaurier_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793871959/dinosaurier_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793871960/dinosaurier_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793871961/dinosaurier_accent_r.webp",
  },
  weltall: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793874757/weltall_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793874759/weltall_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793874760/weltall_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793874761/weltall_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793874762/weltall_accent_r.webp",
  },
  einschulung: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793900837/einschulung_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793900839/einschulung_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793900840/einschulung_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793900841/einschulung_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793900842/einschulung_accent_r.webp",
  },
  ninja: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793908641/ninja_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793908642/ninja_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793957301/ninja_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1793908644/ninja_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1793908645/ninja_accent_r.webp",
  },
  fussball: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1794419310/fussball_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396567/fussball_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396568/fussball_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1794419311/fussball_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1794419313/fussball_accent_r.webp",
  },
  toycars: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396571/toycars_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396572/toycars_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396573/toycars_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396574/toycars_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396575/toycars_accent_r.webp",
  },
  hochzeit: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396576/hochzeit_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396577/hochzeit_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396578/hochzeit_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396579/hochzeit_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396580/hochzeit_accent_r.webp",
  },
  brettspiele: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396581/brettspiele_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396583/brettspiele_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396584/brettspiele_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396585/brettspiele_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1794396585/brettspiele_accent_r.webp",
  },
  bowling: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1794419920/bowling_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1794419922/bowling_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1794419923/bowling_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1794419924/bowling_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1794419925/bowling_accent_r.webp",
  },
  hawaii: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1794425399/hawaii_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1794425400/hawaii_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1794425401/hawaii_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1794425402/hawaii_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1794425403/hawaii_accent_r.webp",
  },
  gaming: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1795181833/gaming_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1795181834/gaming_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1795181835/gaming_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1795181836/gaming_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1795181837/gaming_accent_r.webp",
  },
  kerzenweiss: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1795191182/kerzenweiss_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1795191183/kerzenweiss_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1795191184/kerzenweiss_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1795191185/kerzenweiss_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1795191186/kerzenweiss_accent_r.webp",
  },
  kerzenschwarz: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1795191187/kerzenschwarz_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1795191188/kerzenschwarz_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1795191189/kerzenschwarz_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1795191190/kerzenschwarz_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1795191191/kerzenschwarz_accent_r.webp",
  },
  pferde: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1795790980/pferde_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1795790984/pferde_bg_l.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1795790986/pferde_bg_r.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1795718130/pferde_accent_l.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1795718131/pferde_accent_r.webp",
  },
  natur: {
    logo: "https://res.cloudinary.com/d6sufegz/image/upload/v1790020058/ins_logo.webp",
    plantsLeft: "https://res.cloudinary.com/d6sufegz/image/upload/v1793820226/plants-left.webp",
    plantsRight: "https://res.cloudinary.com/d6sufegz/image/upload/v1793820228/plants-right.webp",
    accentOne: "https://res.cloudinary.com/d6sufegz/image/upload/v1789756199/ins_accent-1.webp",
    accentTwo: "https://res.cloudinary.com/d6sufegz/image/upload/v1789756201/ins_accent-2.webp",
  },
};

// A design with side or floating graphics is a paid one (premium); only the
// plain colour designs are free. Premium designs must be unlocked per user
// (user_entitlements, feature key "theme:<key>") or come with a paid event.
// The DB check constraint only enforces the "theme:%" pattern.
export function isPremiumTheme(theme: ThemeKey): boolean {
  const assets = THEME_ASSETS[theme];
  return Boolean(assets.plantsLeft || assets.plantsRight || assets.accentOne || assets.accentTwo);
}

const ALL_THEME_KEYS = Object.keys(THEME_LABELS) as ThemeKey[];

// The design the create dialog starts with (the first in picker order).
export const DEFAULT_THEME: ThemeKey = ALL_THEME_KEYS[0];

// Both in picker order (THEME_LABELS).
export const PREMIUM_THEMES: readonly ThemeKey[] = ALL_THEME_KEYS.filter(isPremiumTheme);
export const FREE_THEMES: readonly ThemeKey[] = ALL_THEME_KEYS.filter((theme) => !isPremiumTheme(theme));

/** The colour designs' G is light on dark designs: on neutral pages it
 *  needs a tile in the design's colours (see ThemeLogo). */
export function needsLogoTile(theme: ThemeKey): boolean {
  return isColorDesign(theme);
}

/** Picture for link previews (next/og, light background): the colour
 *  designs' G on its tile, otherwise the design's logo. */
export function themeOgImage(theme: ThemeKey): string {
  if (!isColorDesign(theme)) return THEME_ASSETS[theme].logo;
  const [color, tile] = COLOR_DESIGN_COLORS[theme];
  return gLogo(color, tile);
}
