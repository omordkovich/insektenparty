import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { HelpButton } from "@/components/HelpButton";
import { HtmlShell } from "@/components/HtmlShell";
import { SiteThemeScript } from "@/components/SiteThemeScript";
import { isLocale, LOCALES } from "@/i18n/config";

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
      {children}
      <HelpButton />
    </HtmlShell>
  );
}
