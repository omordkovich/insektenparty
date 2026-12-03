import { getTranslations } from "next-intl/server";
import { ContentPage } from "@/components/ContentPage";
import { HelpChat } from "@/components/HelpChat";
import { type LocaleParams, pageLocale } from "@/i18n/page-locale";
import { helpTopics } from "@/lib/help-knowledge";
import { HELP_EMAIL } from "@/lib/help-mail";
import { pageMetadata } from "@/lib/page-metadata";
import { HELP_PATH } from "@/lib/site";

// Help page (/hilfe in every language): the help chat plus every help topic
// as plain, indexable text. Static - the chat reads the login in the browser.
// No own FAQPage JSON-LD: the start page already carries the FAQ.
export async function generateMetadata({ params }: LocaleParams) {
  const locale = await pageLocale(params);
  const t = await getTranslations({ locale, namespace: "help" });
  return pageMetadata({
    title: t("metaTitle"),
    description: t("metaDescription"),
    path: HELP_PATH,
    locale,
    alternates: true,
  });
}

export default async function HelpPage({ params }: LocaleParams) {
  const locale = await pageLocale(params);
  const t = await getTranslations({ locale, namespace: "help" });
  return (
    <ContentPage title={t("pageTitle")}>
      <p className="text-lg text-muted">{t("pageIntro")}</p>

      <div className="mt-6 rounded-3xl border border-leaf/20 bg-surface p-4 sm:p-6">
        <HelpChat variant="embedded" />
      </div>

      <h2 className="mt-10 font-display text-2xl text-leaf-dark">{t("allTopicsHeading")}</h2>
      <div className="mt-4 space-y-6">
        {helpTopics(locale).map((topic) => (
          <section key={topic.id} id={topic.id}>
            <h3 className="font-bold text-ink">{topic.question}</h3>
            {topic.answer.split("\n\n").map((paragraph) => (
              <p key={paragraph} className="mt-1 text-muted">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>

      <h2 className="mt-10 font-display text-2xl text-leaf-dark">{t("contactHeading")}</h2>
      <p className="mt-2 text-muted">
        {t("contactText")}{" "}
        <a href={`mailto:${HELP_EMAIL}`} className="underline underline-offset-2 hover:text-leaf-dark">
          {HELP_EMAIL}
        </a>
        .
      </p>
    </ContentPage>
  );
}
