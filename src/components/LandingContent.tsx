import { Link } from "@/i18n/navigation";
import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { faqEntries } from "@/lib/faq";
import { siteStructuredData } from "@/lib/structured-data";
import { occasionsPath } from "@/lib/occasions";
import { COMPARISON_PATH } from "@/lib/comparison";
import { AuthButtons } from "./AuthButtons";
import { cardClass } from "./card";
import { FaqSection } from "./FaqSection";
import { HeroImageBeside } from "./HeroImageBeside";
import { HowItWorks } from "./HowItWorks";
import { JsonLd } from "./JsonLd";
import { ReviewsBanner } from "./ReviewsBanner";
import { GuestIcon, ListCheckIcon, PaletteIcon, ShareIcon } from "./LandingIcons";

// Positioning (owner's decision 2026-12-13): a guest list that looks good and
// suits the occasion first, then simple, the host's own questions, sharing.
const BENEFITS: { key: "Design" | "Simple" | "Questions" | "Share"; icon: ReactNode }[] = [
  { key: "Design", icon: <PaletteIcon /> },
  { key: "Simple", icon: <GuestIcon /> },
  { key: "Questions", icon: <ListCheckIcon /> },
  { key: "Share", icon: <ShareIcon /> },
];

// "Why GASTZILLA?": the alternatives as categories, never by brand name -
// the full comparison with named tools is /vergleich.
const WHY_ROWS = ["Chat", "Planner", "Cards", "Us"] as const;

// Start page content - the part search engines index. Logged-in users pass
// their event list as `hero`, which replaces the intro section at the top.
export async function LandingContent({ hero }: { hero?: ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslations("home");
  return (
    <div className="w-full max-w-3xl space-y-8">
      <JsonLd data={siteStructuredData(locale)} />
      {hero ?? (
        <section className="text-center md:text-left">
          <HeroImageBeside
            src="https://res.cloudinary.com/d6sufegz/image/upload/v1797258511/girl_main.webp"
            width={1750}
            height={2048}
          >
            <h1 className="font-display text-3xl leading-tight text-leaf-dark sm:text-5xl">
              {t("title")}
            </h1>
            <p className="mt-4 text-xl font-bold text-tagline sm:text-2xl">
              {t("tagline")}
            </p>
            <p className="mx-auto mt-4 max-w-xl text-lg text-muted md:mx-0 md:max-w-none">
              {t("intro")}
            </p>
            <div className="mt-6 flex justify-center md:justify-start">
              <AuthButtons registerLabel={t("startFree")} />
            </div>
          </HeroImageBeside>
        </section>
      )}

      <section aria-labelledby="benefits-title" className={cardClass}>
        <h2 id="benefits-title" className="sr-only">
          {t("benefitsTitle")}
        </h2>
        <ul className="grid gap-6 sm:grid-cols-2">
          {BENEFITS.map((benefit) => (
            <li key={benefit.key} className="text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-leaf/10 text-leaf-dark">
                {benefit.icon}
              </span>
              <h3 className="mt-3 font-display text-lg text-leaf-dark">{t(`benefit${benefit.key}Title`)}</h3>
              <p className="mt-1 text-sm text-muted">{t(`benefit${benefit.key}Text`)}</p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-center text-sm">
          <Link href={occasionsPath(locale)} className="font-bold text-leaf-dark underline underline-offset-2">
            {t("occasionsLink")}
          </Link>
        </p>
      </section>

      <HowItWorks />

      <section aria-labelledby="why-title" className={cardClass}>
        <h2 id="why-title" className="text-center font-display text-2xl text-leaf-dark sm:text-3xl">
          {t("whyTitle")}
        </h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {WHY_ROWS.map((row) => (
            <li
              key={row}
              className={
                row === "Us"
                  ? "rounded-2xl border-2 border-leaf/40 bg-leaf/10 p-4"
                  : "rounded-2xl border border-leaf/15 p-4"
              }
            >
              <h3 className="font-display text-lg text-leaf-dark">{t(`why${row}Title`)}</h3>
              <p className="mt-1 text-sm text-muted">{t(`why${row}Text`)}</p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-center text-sm">
          <Link href={COMPARISON_PATH} className="font-bold text-leaf-dark underline underline-offset-2">
            {t("whyLink")}
          </Link>
        </p>
      </section>

      <FaqSection items={faqEntries(locale)}>
        <p className="mt-6 text-center text-sm text-muted">
          {t("aboutLead")}{" "}
          <Link href="/about" className="font-bold text-leaf-dark underline underline-offset-2">
            {t("aboutLink")}
          </Link>
        </p>
      </FaqSection>

      <ReviewsBanner />
    </div>
  );
}
