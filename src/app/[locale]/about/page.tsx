import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/config";
import { type LocaleParams, pageLocale } from "@/i18n/page-locale";
import { Link } from "@/i18n/navigation";
import { ContentPage } from "@/components/ContentPage";
import { JsonLd } from "@/components/JsonLd";
import { UpdatedDate } from "@/components/UpdatedDate";
import { COMPARISON_PATH } from "@/lib/comparison";
import { LEGAL_INFO } from "@/lib/legal-info";
import { pageMetadata } from "@/lib/page-metadata";
import { ABOUT_UPDATED, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { aboutStructuredData } from "@/lib/structured-data";

export async function generateMetadata({ params }: LocaleParams) {
  const locale = await pageLocale(params);
  const t = await getTranslations({ locale, namespace: "aboutPage" });
  return pageMetadata({
    title: t("metaTitle"),
    description: t("description"),
    path: "/about",
    locale,
    alternates: true,
  });
}

// The owner's name as readers of each language write it. The legal texts
// keep the official spelling (LEGAL_INFO.name) in every language.
const OWNER_NAME: Record<Locale, string> = {
  de: LEGAL_INFO.name,
  en: LEGAL_INFO.name,
  ru: "Олег Мордкович",
};

const VALUES = ["noAds", "noTracking", "euServers", "notIndexed"] as const;

const LINK_CLASS = "font-bold text-leaf-dark underline underline-offset-2";

function externalLink(href: string, rel = "noopener noreferrer") {
  return function ExternalLink(chunks: ReactNode) {
    return (
      <a href={href} target="_blank" rel={rel} className={LINK_CLASS}>
        {chunks}
      </a>
    );
  };
}

// The same page in every language (texts: "aboutPage" in messages/*.json).
export default async function AboutPage({ params }: LocaleParams) {
  const locale = await pageLocale(params);
  const t = await getTranslations("aboutPage");
  const businessUrl = locale === DEFAULT_LOCALE ? LEGAL_INFO.businessUrlDe : LEGAL_INFO.businessUrl;

  return (
    <ContentPage title={t("title")}>
      <JsonLd data={aboutStructuredData({ updated: ABOUT_UPDATED, locale, name: t("metaTitle") })} />
      <div className="space-y-4 text-lg text-muted">
        <p>{t("intro")}</p>
        <p>
          {t.rich("owner", {
            name: OWNER_NAME[locale],
            business: LEGAL_INFO.businessName,
            owner: (chunks) => <strong className="text-leaf-dark">{chunks}</strong>,
            businessLink: externalLink(businessUrl),
          })}
        </p>
      </div>

      <h2 className="mt-8 font-display text-2xl text-leaf-dark">{t("valuesTitle")}</h2>
      <ul className="mt-3 space-y-2 text-muted">
        {VALUES.map((value) => (
          <li key={value} className="flex items-start gap-2">
            <span aria-hidden="true" className="font-bold text-leaf-dark">
              ✓
            </span>
            {t(`values.${value}`)}
          </li>
        ))}
      </ul>

      <h2 className="mt-8 font-display text-2xl text-leaf-dark">{t("purposeTitle")}</h2>
      <p className="mt-3 text-muted">
        {t.rich("purpose", {
          compare: (chunks) => (
            <Link href={COMPARISON_PATH} className={LINK_CLASS}>
              {chunks}
            </Link>
          ),
        })}
      </p>

      <h2 className="mt-8 font-display text-2xl text-leaf-dark">{t("contactTitle")}</h2>
      <p className="mt-3 text-muted">
        {t.rich("contact", {
          email: LEGAL_INFO.email,
          instagram: INSTAGRAM_HANDLE,
          emailLink: (chunks) => (
            <a href={`mailto:${LEGAL_INFO.email}`} className={LINK_CLASS}>
              {chunks}
            </a>
          ),
          instagramLink: externalLink(INSTAGRAM_URL, "me noopener noreferrer"),
        })}
      </p>

      <UpdatedDate date={ABOUT_UPDATED} className="mt-8 text-center" />
    </ContentPage>
  );
}
