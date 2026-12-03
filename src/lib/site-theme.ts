// Light/dark mode of the site pages (not event pages - those always use the
// event's theme). Light is the default; the browser's own color-scheme
// preference is deliberately ignored. The choice is a plain preference the
// visitor sets themselves, kept in localStorage on this device.

export type SiteTheme = "light" | "dark";

const STORAGE_KEY = "gastzilla-site-theme";

// Attribute on <html> that switches the CSS variables (see globals.css).
export const SITE_THEME_ATTRIBUTE = "data-site-theme";

// Inlined at the top of <body> on site pages and run before the first
// paint, so a dark-mode visitor never sees a light flash.
export const SITE_THEME_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})==="dark")document.documentElement.setAttribute("${SITE_THEME_ATTRIBUTE}","dark")}catch(e){}`;

// --- Browser-only helpers ---

// localStorage can throw (blocked site data, some private modes) - the
// choice then lasts until the next full page load.
let memoryTheme: SiteTheme | null = null;

export function readSiteTheme(): SiteTheme {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "dark" || stored === "light") return stored;
  } catch {
    // fall through
  }
  return memoryTheme ?? "light";
}

const listeners = new Set<() => void>();

// For useSyncExternalStore: the active mode is the <html> attribute.
export function subscribeSiteTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isSiteThemeDark(): boolean {
  return document.documentElement.getAttribute(SITE_THEME_ATTRIBUTE) === "dark";
}

export function applySiteTheme(theme: SiteTheme): void {
  if (theme === "dark") document.documentElement.setAttribute(SITE_THEME_ATTRIBUTE, "dark");
  else document.documentElement.removeAttribute(SITE_THEME_ATTRIBUTE);
  listeners.forEach((listener) => listener());
}

export function saveSiteTheme(theme: SiteTheme): void {
  memoryTheme = theme;
  applySiteTheme(theme);
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // memoryTheme keeps it for this page
  }
}
