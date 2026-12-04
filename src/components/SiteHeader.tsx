import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { GastzillaLogo } from "./GastzillaLogo";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeToggle } from "./ThemeToggle";

type SiteHeaderProps = {
  /** Shown in the top right corner next to the language menu (the account button). */
  action?: ReactNode;
  /** Event pages always use the event's language - no menu there. */
  languageSwitcher?: boolean;
  /** Light/dark switch (top left). Off on event pages and design previews:
   *  they always show the event theme. Defaults to languageSwitcher. */
  themeToggle?: boolean;
};

// Sync (useTranslations) so client pages like EventLockedPage can render it too.
export function SiteHeader({ action, languageSwitcher = true, themeToggle = languageSwitcher }: SiteHeaderProps) {
  const t = useTranslations("header");
  const hasCorner = languageSwitcher || action;
  return (
    <header className="relative flex justify-center p-4">
      {themeToggle ? (
        <div className="absolute left-3 top-3">
          <ThemeToggle />
        </div>
      ) : null}
      <Link href="/" aria-label={t("homeLabel")}>
        {/* Coloured via .site-logo: black/white on site pages, the heading
            colour on themed pages (design pages) - black alone vanishes on
            dark designs. */}
        <GastzillaLogo className="site-logo block h-auto w-64" />
      </Link>
      {hasCorner ? (
        // Phones: stacked, so both buttons fit beside the centred logo.
        <div className="absolute right-3 top-3 flex flex-col items-end gap-2 sm:flex-row sm:items-center">
          {languageSwitcher ? <LanguageSwitcher signedIn={Boolean(action)} /> : null}
          {action}
        </div>
      ) : null}
    </header>
  );
}
