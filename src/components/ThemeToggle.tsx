"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { isSiteThemeDark, saveSiteTheme, subscribeSiteTheme } from "@/lib/site-theme";

// Top-left light/dark switch, styled like the round header buttons on the
// right (language, account). From sm: a pill whose knob sits left with a
// sun (light) or right with a moon (dark); phones: just the round knob, so
// it fits beside the logo (like the language globe). Knob position and
// icons follow the <html> attribute via CSS (site-dark: variant), so they
// are right before hydration too.
export function ThemeToggle() {
  const t = useTranslations("header");
  const dark = useSyncExternalStore(subscribeSiteTheme, isSiteThemeDark, () => false);

  function toggle() {
    saveSiteTheme(dark ? "light" : "dark");
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={t("darkMode")}
      title={t("darkMode")}
      onClick={toggle}
      className="relative block h-11 w-11 rounded-full border border-leaf/30 bg-[var(--surface)] text-leaf-dark shadow-(--shadow) transition hover:bg-leaf/10 sm:w-[4.75rem]"
    >
      {/* The inactive mode's icon, faint, on the free side of the pill. */}
      <span className="absolute inset-y-0 left-0 hidden w-[2.625rem] items-center justify-center text-muted/60 sm:site-dark:flex">
        <SunIcon />
      </span>
      <span className="absolute inset-y-0 right-0 hidden w-[2.625rem] items-center justify-center text-muted/60 sm:flex sm:site-dark:hidden">
        <MoonIcon />
      </span>
      <span className="absolute top-1/2 left-[5px] flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-leaf/15 transition-transform duration-200 sm:site-dark:translate-x-8">
        <span className="site-dark:hidden">
          <SunIcon />
        </span>
        <span className="hidden site-dark:block">
          <MoonIcon />
        </span>
      </span>
    </button>
  );
}

function SunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="block">
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="block">
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
