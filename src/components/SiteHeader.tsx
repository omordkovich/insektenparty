import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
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

const LOGO_SRC = "https://res.cloudinary.com/d6sufegz/image/upload/v1789641286/banner_l.webp";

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
        {/* The logo (black on transparent) is used as a mask, like the
            "made with" badge, so a themed page (design pages) fills it with
            its heading colour - black alone vanishes on dark designs. */}
        <span
          aria-hidden="true"
          className="made-with-badge block aspect-[256/91] w-64"
          style={{ maskImage: `url(${LOGO_SRC})`, WebkitMaskImage: `url(${LOGO_SRC})` }}
        />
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
