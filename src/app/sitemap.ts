import type { MetadataRoute } from "next";
import { LOCALES } from "@/i18n/config";
import { languageAlternates, localizedPath } from "@/lib/page-metadata";
import { LEGAL_DOCUMENTS, type LegalDocument } from "@/lib/legal-documents";
import { PRIVACY_VERSION, TERMS_VERSION, WITHDRAWAL_VERSION } from "@/lib/legal-info";
import { COMPARISON_PATH, comparisonFor } from "@/lib/comparison";
import { ABOUT_UPDATED, HELP_PATH, HELP_UPDATED, SITE_URL } from "@/lib/site";
import { latestOccasionUpdate, occasionAlternates, occasionPath, occasionsFor, occasionsPath } from "@/lib/occasions";
import { OCCASION_SECTION } from "@/lib/occasion-slugs";
import { DESIGN_SECTION } from "@/lib/design-slugs";
import { designAlternates, designPath, designsFor, designsPath, latestDesignUpdate } from "@/lib/designs";
import { REVIEWS_PAGE_PATH, reviewsSitemapEntries } from "@/lib/reviews-page";
import { getLatestApproval } from "@/repositories/review-repository";

// The reviews page joins the sitemap once a review is approved - checked
// at most once an hour.
export const revalidate = 3600;

async function latestApproval(): Promise<Date | null> {
  try {
    return await getLatestApproval();
  } catch (error) {
    console.error("sitemap: loading reviews failed:", error);
    return null;
  }
}

// Date of the last real content change per page - search engines only
// trust lastModified while it stays accurate, so bump these by hand when a
// page's text changes (privacy policy and terms follow their versions).
const HOME_UPDATED = "2026-11-27";
const LEGAL_UPDATED: Record<LegalDocument, string> = {
  imprint: "2026-12-11",
  privacy: PRIVACY_VERSION,
  terms: TERMS_VERSION,
  withdrawal: WITHDRAWAL_VERSION,
};

function absolute(paths: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(paths).map(([lang, path]) => [lang, `${SITE_URL}${path}`]));
}

// Only public, indexable pages - never event pages (/event/...).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const reviews = reviewsSitemapEntries(await latestApproval());
  return [
    ...LOCALES.map((locale) => ({
      url: `${SITE_URL}${localizedPath("/", locale)}`,
      lastModified: HOME_UPDATED,
      changeFrequency: "weekly" as const,
      priority: 1,
      alternates: { languages: absolute(languageAlternates("/")) },
    })),
    ...LOCALES.map((locale) => ({
      url: `${SITE_URL}${localizedPath("/about", locale)}`,
      lastModified: ABOUT_UPDATED,
      changeFrequency: "monthly" as const,
      priority: 0.7,
      alternates: { languages: absolute(languageAlternates("/about")) },
    })),
    ...LOCALES.map((locale) => ({
      url: `${SITE_URL}${localizedPath(COMPARISON_PATH, locale)}`,
      lastModified: comparisonFor(locale).updated,
      changeFrequency: "monthly" as const,
      priority: 0.8,
      alternates: { languages: absolute(languageAlternates(COMPARISON_PATH)) },
    })),
    ...LOCALES.map((locale) => ({
      url: `${SITE_URL}${localizedPath(HELP_PATH, locale)}`,
      lastModified: HELP_UPDATED,
      changeFrequency: "monthly" as const,
      priority: 0.5,
      alternates: { languages: absolute(languageAlternates(HELP_PATH)) },
    })),
    ...reviews.map(({ locale, lastModified }) => ({
      url: `${SITE_URL}${localizedPath(REVIEWS_PAGE_PATH, locale)}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.6,
      alternates: { languages: absolute(languageAlternates(REVIEWS_PAGE_PATH)) },
    })),
    // Legal texts exist in every language (the German one is binding).
    ...(Object.keys(LEGAL_DOCUMENTS) as LegalDocument[]).flatMap((doc) =>
      LOCALES.map((locale) => ({
        url: `${SITE_URL}${localizedPath(LEGAL_DOCUMENTS[doc].href, locale)}`,
        lastModified: LEGAL_UPDATED[doc],
        changeFrequency: "yearly" as const,
        priority: 0.2,
        alternates: { languages: absolute(languageAlternates(LEGAL_DOCUMENTS[doc].href)) },
      })),
    ),
    ...LOCALES.flatMap((locale) => [
      {
        url: `${SITE_URL}${localizedPath(occasionsPath(locale), locale)}`,
        lastModified: latestOccasionUpdate(locale),
        changeFrequency: "monthly" as const,
        priority: 0.8,
        alternates: { languages: absolute(languageAlternates(OCCASION_SECTION)) },
      },
      ...occasionsFor(locale).map((occasion) => ({
        url: `${SITE_URL}${localizedPath(occasionPath(occasion), locale)}`,
        lastModified: occasion.updated,
        changeFrequency: "monthly" as const,
        priority: 0.8,
        alternates: { languages: absolute(languageAlternates(occasionAlternates(occasion.id))) },
      })),
    ]),
    ...LOCALES.flatMap((locale) => [
      {
        url: `${SITE_URL}${localizedPath(designsPath(locale), locale)}`,
        lastModified: latestDesignUpdate(locale),
        changeFrequency: "monthly" as const,
        priority: 0.7,
        alternates: { languages: absolute(languageAlternates(DESIGN_SECTION)) },
      },
      ...designsFor(locale).map((design) => ({
        url: `${SITE_URL}${localizedPath(designPath(design), locale)}`,
        lastModified: design.updated,
        changeFrequency: "monthly" as const,
        priority: 0.6,
        alternates: { languages: absolute(languageAlternates(designAlternates(design.theme))) },
      })),
    ]),
  ];
}
