import { splitLocalePrefix } from "@/i18n/locale-path";
import { logoSvg } from "@/lib/logo";
import { INSTAGRAM_URL, SITE_URL } from "@/lib/site";

// "Under construction" mode for the public domain, switched on with the env
// var MAINTENANCE_MODE=true (on Vercel; needs a redeploy). Only gastzilla.de
// and www are affected - Vercel deployment URLs and localhost keep showing
// the real app, so it can still be tested. Existing invitations keep
// working: event pages and everything they use (API, e-mail links, legal
// pages from their footer, link previews) stay reachable - only the start
// page, "Über uns" and the occasion pages (/einladung...) show the
// placeholder.

const SITE_HOST = new URL(SITE_URL).host;
const MAINTENANCE_HOSTS = new Set([SITE_HOST, `www.${SITE_HOST}`]);
const ALWAYS_REACHABLE = new Set([
  "/impressum",
  "/datenschutz",
  "/agb",
  "/widerruf",
  "/robots.txt",
  "/sitemap.xml",
  "/llms.txt",
  // IndexNow key file (src/lib/search-engines.ts) - search engines check it.
  "/indexnow-key.txt",
  // AI-agent discovery (src/lib/ard.ts) - must load even under construction.
  "/.well-known/ard.json",
  "/.well-known/ai-catalog.json",
  "/favicon.ico",
  "/opengraph-image",
]);
// Whole sections, matched as "/event" or "/event/..." (not "/events").
// "/p" is the old event prefix - kept so its redirect still works.
// "/feedback", "/logo-meldung": feedback, unsubscribe and moderation pages
// (links in mails).
const ALWAYS_REACHABLE_SECTIONS = ["/event", "/p", "/api", "/auth", "/feedback", "/logo-meldung"];

function isAlwaysReachable(rawPathname: string): boolean {
  // The other languages' versions (/en/impressum …) follow their German
  // counterparts.
  const pathname = splitLocalePrefix(rawPathname).path;
  return (
    ALWAYS_REACHABLE.has(pathname) ||
    ALWAYS_REACHABLE_SECTIONS.some((section) => pathname === section || pathname.startsWith(`${section}/`))
  );
}

export function shouldShowMaintenance({
  enabled,
  host,
  pathname,
}: {
  enabled: string | undefined;
  host: string;
  pathname: string;
}): boolean {
  if (enabled !== "true") return false;
  if (!MAINTENANCE_HOSTS.has(host.toLowerCase())) return false;
  return !isAlwaysReachable(pathname);
}


// A self-contained page (no React, no database) so it works even when the
// app itself is broken. Colors match the neutral start page.
export function maintenanceHtml(): string {
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>GASTZILLA - bald wieder da</title>
<style>
  body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center;
         padding: 24px; box-sizing: border-box; background: #f4f4f5; color: #243528; text-align: center;
         font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
  svg { width: min(256px, 70vw); height: auto; }
  h1 { margin: 32px 0 8px; font-size: 1.6rem; color: #1f5a34; }
  p { margin: 0; max-width: 28rem; color: #4d6354; line-height: 1.5; }
  nav { margin-top: 48px; font-size: .875rem; }
  a { color: #4d6354; margin: 0 8px; }
</style>
</head>
<body>
  ${logoSvg("#000000").replace("<svg ", '<svg role="img" aria-label="GASTZILLA" ')}
  <h1>Hier wird gerade gebaut</h1>
  <p>GASTZILLA ist bald wieder für dich da - digitale Einladungen &amp; Gästelisten für jedes Event.</p>
  <nav><a href="${INSTAGRAM_URL}" rel="me noopener noreferrer">Instagram</a><a href="/impressum">Impressum</a><a href="/datenschutz">Datenschutz</a></nav>
</body>
</html>`;
}
