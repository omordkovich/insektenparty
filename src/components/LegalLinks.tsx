import { getLocale, getTranslations } from "next-intl/server";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import { BALODEC_LETTERS_PATH, BALODEC_SYMBOL_PATH, BALODEC_VIEWBOX } from "@/lib/balodec-logo";
import { Link } from "@/i18n/navigation";
import { designSectionPath } from "@/lib/design-slugs";
import { LEGAL_DOCUMENTS, type LegalDocument } from "@/lib/legal-documents";
import { LEGAL_INFO } from "@/lib/legal-info";
import { HELP_PATH, INSTAGRAM_URL } from "@/lib/site";
import { CookieSettingsLink } from "./CookieSettingsLink";

const PAGE_LINKS: LegalDocument[] = ["privacy", "imprint", "terms", "withdrawal"];

const linkClass = "text-sm text-muted underline underline-offset-2 hover:text-leaf-dark";

// Hilfe / Zahlungsarten / Über uns / Designs / Instagram / Cookies / Datenschutz / Impressum / AGB / Widerruf - must be
// reachable from every page, with or without the "made with" badge above it.
// Legal texts link to their own pages; "Cookies" is a settings dialog, not a
// document, so it stays an overlay.
// Event pages pass showHelp={false}: the help is for hosts, not for guests.
// Below the links the BALODEC logo (site pages only - event pages pass
// showMaker={false}).
export async function LegalLinks({
  className = "",
  showHelp = true,
  showMaker = true,
}: {
  className?: string;
  showHelp?: boolean;
  showMaker?: boolean;
}) {
  const t = await getTranslations("legal");
  const locale = await getLocale();
  const nav = (
    <nav
      aria-label={t("navLabel")}
      className={`flex flex-wrap justify-center gap-x-4 gap-y-1 ${showMaker ? "" : className}`}
    >
      {showHelp ? (
        <>
          <Link href={HELP_PATH} className={linkClass}>
            {t("help")}
          </Link>
          {/* The help topic listing them (src/lib/products.ts PAYMENT_METHODS). */}
          <Link href={`${HELP_PATH}#payment-methods`} className={linkClass}>
            {t("paymentMethods")}
          </Link>
        </>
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
  if (!showMaker) return nav;
  return (
    <div className={className}>
      {nav}
      <a
        href={locale === "de" ? LEGAL_INFO.businessUrlDe : LEGAL_INFO.businessUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={LEGAL_INFO.businessName}
        // -mb-10: the pages end with py-16 - the logo sits 1.5rem above the
        // bottom edge instead of 4rem.
        className="maker-logo mx-auto -mb-10 mt-5 block w-fit opacity-70 transition hover:opacity-100"
      >
        {/* Inline SVG in currentColor: black, white in dark mode - see
            .maker-logo in globals.css. */}
        <svg viewBox={BALODEC_VIEWBOX} aria-hidden="true" focusable="false" className="block h-auto w-24">
          <path fill="currentColor" d={BALODEC_LETTERS_PATH} />
          <path fill="currentColor" fillRule="evenodd" d={BALODEC_SYMBOL_PATH} />
        </svg>
      </a>
    </div>
  );
}
