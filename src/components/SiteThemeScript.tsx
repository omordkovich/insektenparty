"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { applySiteTheme, readSiteTheme, SITE_THEME_SCRIPT } from "@/lib/site-theme";

const noSubscription = () => () => {};

// Applies the stored light/dark choice on site pages. The inline script
// covers the server HTML (runs before the first paint); like
// ConsentBannerScript it is not rendered again in the browser. The effect
// covers client-side switches from an event page, which rebuild <html>
// without the attribute.
export function SiteThemeScript() {
  const fromServerHtml = useSyncExternalStore(
    noSubscription,
    () => false,
    () => true,
  );
  useLayoutEffect(() => {
    applySiteTheme(readSiteTheme());
  }, []);
  return fromServerHtml ? <script dangerouslySetInnerHTML={{ __html: SITE_THEME_SCRIPT }} /> : null;
}
