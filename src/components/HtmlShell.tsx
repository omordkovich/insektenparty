import { NextIntlClientProvider } from "next-intl";
import { M_PLUS_Rounded_1c, Nunito } from "next/font/google";
import type { ReactNode } from "react";
import { ConsentBannerScript } from "@/components/ConsentBannerScript";
import { CookieBanner } from "@/components/CookieBanner";
import type { Locale } from "@/i18n/config";
import { MESSAGES } from "@/i18n/messages";

// Both with Cyrillic: event pages may be Russian. M PLUS Rounded 1c took
// over from Fredoka (no Cyrillic) - round, friendly headings. Together they
// are "Wie im Design" under "Schriften & Farben" (lib/event-style.ts).
const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin", "cyrillic"],
});

const mplus = M_PLUS_Rounded_1c({
  variable: "--font-mplus",
  weight: ["400", "500", "700", "800"],
  subsets: ["latin", "cyrillic"],
  // Its Japanese slices would otherwise all be preloaded (~4 MB per page).
  preload: false,
});

type HtmlShellProps = {
  locale: Locale;
  children: ReactNode;
  /** Event pages: the theme wrapper. Portalled dialogs (data-theme-root)
   *  and the cookie banner live inside it so they take the event's theme. */
  themeClassName?: string;
};

// <html>/<body> for both root layouts: the site ([locale]) and event pages
// (whose language comes from the event, not the URL).
export function HtmlShell({ locale, children, themeClassName }: HtmlShellProps) {
  return (
    // suppressHydrationWarning: the inline script below may add an attribute
    // to <html> before React hydrates.
    <html lang={locale} className={`${nunito.variable} ${mplus.variable} h-full`} suppressHydrationWarning>
      <body className="min-h-full antialiased">
        {/* First in <body> (no own <head> needed): it runs while parsing,
            before the cookie banner further down is painted. */}
        <ConsentBannerScript />
        <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="Europe/Berlin">
          {themeClassName !== undefined ? (
            <div className={themeClassName} data-theme-root>
              {children}
              <CookieBanner insideEvent />
            </div>
          ) : (
            <>
              {children}
              <CookieBanner />
            </>
          )}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
