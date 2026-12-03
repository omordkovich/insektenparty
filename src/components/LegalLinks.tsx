import { getLocale, getTranslations } from "next-intl/server";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import { Link } from "@/i18n/navigation";
import { designSectionPath } from "@/lib/design-slugs";
import { LEGAL_DOCUMENTS, type LegalDocument } from "@/lib/legal-documents";
import { HELP_PATH, INSTAGRAM_URL } from "@/lib/site";
import { CookieSettingsLink } from "./CookieSettingsLink";

const PAGE_LINKS: LegalDocument[] = ["privacy", "imprint", "terms", "withdrawal"];

const linkClass = "text-sm text-muted underline underline-offset-2 hover:text-leaf-dark";

// Hilfe / Über uns / Designs / Instagram / Cookies / Datenschutz / Impressum / AGB / Widerruf - must be
// reachable from every page, with or without the "made with" badge above it.
// Legal texts link to their own pages; "Cookies" is a settings dialog, not a
// document, so it stays an overlay.
// Event pages pass showHelp={false}: the help is for hosts, not for guests.
export async function LegalLinks({ className = "", showHelp = true }: { className?: string; showHelp?: boolean }) {
  const t = await getTranslations("legal");
  const locale = await getLocale();
  return (
    <nav
      aria-label={t("navLabel")}
      className={`flex flex-wrap justify-center gap-x-4 gap-y-1 ${className}`}
    >
      {showHelp ? (
        <Link href={HELP_PATH} className={linkClass}>
          {t("help")}
        </Link>
      ) : null}
      <Link href="/about" className={linkClass}>
        {t("about")}
      </Link>
      <Link href={designSectionPath(isLocale(locale) ? locale : DEFAULT_LOCALE)} className={linkClass}>
        {t("designs")}
      </Link>
      <a href={INSTAGRAM_URL} target="_blank" rel="me noopener noreferrer" className={linkClass}>
        Instagram
      </a>
      <CookieSettingsLink />
      {PAGE_LINKS.map((doc) => (
        <Link key={doc} href={LEGAL_DOCUMENTS[doc].href} className={linkClass}>
          {t(`labels.${doc}`)}
        </Link>
      ))}
    </nav>
  );
}
