"use client";

import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import { applySiteTheme, keepColorSchemeMeta, readSiteTheme, SITE_THEME_SCRIPT } from "@/lib/site-theme";

const noSubscription = () => () => {};

// Applies the stored light/dark choice on site pages. The inline script
// covers the server HTML (runs before the first paint); like
// ConsentBannerScript it is not rendered again in the browser. The layout
// effect covers a client-side switch from an event page, which rebuilds
// <html> without the attribute; keepColorSchemeMeta keeps
// <meta name="color-scheme"> in line across page changes.
export function SiteThemeScript() {
  const fromServerHtml = useSyncExternalStore(
    noSubscription,
    () => false,
    () => true,
  );
  useLayoutEffect(() => {
    applySiteTheme(readSiteTheme());
  }, []);
  useEffect(() => keepColorSchemeMeta(), []);
  return fromServerHtml ? <script dangerouslySetInnerHTML={{ __html: SITE_THEME_SCRIPT }} /> : null;
}
