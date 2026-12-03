import type { Viewport } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { HelpButton } from "@/components/HelpButton";
import { HtmlShell } from "@/components/HtmlShell";
import { SiteThemeScript } from "@/components/SiteThemeScript";
import { isLocale, LOCALES } from "@/i18n/config";

// <meta name="color-scheme" content="only light">: many mobile browsers
// (Samsung Internet, Mi Browser, ...) only check this tag, not the CSS
// property, before applying their own forced dark mode. The site's dark
// mode switches it to "only dark" (see lib/site-theme.ts). Not on event
// pages (own root layout) - they keep their event theme.
export const viewport: Viewport = { colorScheme: "only light" };

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  // HelpButton and the light/dark mode only here, not in HtmlShell: event
  // pages (own root layout) must not get them.
  return (
    <HtmlShell locale={locale}>
      <SiteThemeScript />
      {/* Page colour layer - see .site-page-bg in globals.css. */}
      <div className="site-page-bg" aria-hidden="true" />
      {children}
      <HelpButton />
    </HtmlShell>
  );
}
