import { COMPARISON_PATH, comparisonBreadcrumbs, comparisonFor } from "@/lib/comparison";
import {
  type Design,
  designBreadcrumbs,
  designPath,
  designsFor,
  designsHub,
  designsHubBreadcrumbs,
  designsPath,
} from "@/lib/designs";
import { LOCALES, type Locale } from "@/i18n/config";
import { faqEntries, type FaqItem } from "@/lib/faq";
import { localizedPath } from "@/lib/page-metadata";
import { LEGAL_INFO } from "@/lib/legal-info";
import { INSTAGRAM_URL, SITE_DESCRIPTIONS, SITE_NAME, SITE_URL } from "@/lib/site";
import {
  type Breadcrumb,
  hubBreadcrumbs,
  type Occasion,
  occasionBreadcrumbs,
  occasionPath,
  occasionsFor,
  occasionsHub,
  occasionsPath,
} from "@/lib/occasions";

// What GASTZILLA can do, in one line each - listed as featureList so
// search engines and AI assistants can tell what the app is for.
export const FEATURES = [
  "Digitale Einladungsseite für Geburtstag, Kindergeburtstag, Hochzeit, Grillabend oder Firmenfeier",
  "Designs für jeden Anlass: Farbdesigns kostenlos, dazu kostenpflichtige Premium-Designs",
  "Gäste sagen über einen Link zu oder ab - ohne Konto und ohne App",
  "Terminabstimmung: 2-4 Terminvorschläge, Gäste stimmen per Link ab, der gewählte Termin wird mit einem Klick zur Gästeliste - mit fertiger Terminbestätigung zum Teilen (kostenpflichtiges Extra)",
  "Begleitpersonen, Kinder, Mitbringsel und Nachrichten direkt bei der Zusage",
  "Auf Wunsch Teilnehmerzahl begrenzen - Begleitpersonen zählen mit, ist alles voll, sind nur noch Absagen möglich",
  "Eigene Fragen an die Gäste, passend zum Anlass: bis zu fünf Ja/Nein-Fragen, z. B. Essenswunsch, Übernachtung oder Kinder - Gäste haken bei der Zusage an, was zutrifft",
  "Gästeliste in Echtzeit mit Benachrichtigung per E-Mail bei jeder Zu- und Absage",
  "Optionaler Passwortschutz für Event-Seite und Gästeliste - Gäste können das Passwort beim Gastgeber anfragen",
  "Teilen per WhatsApp, SMS, Signal, Telegram, E-Mail, Link oder QR-Code",
  "Fertige Einladung mit Datum, Ort und Link - Formulierungen anpassbar, als Nachricht teilen, kopieren oder auf dem Handy direkt als SMS verschicken",
  "Einladungskarte als Bild im Design des Events, mit QR-Code statt Link - zum Teilen, Speichern oder Ausdrucken",
  "Fertiger Text, der nach einer Terminabstimmung allen den festgelegten Termin mitteilt",
  "Termin in den eigenen Kalender übernehmen",
  "Werbefrei, ohne Tracking-Cookies, Daten in der EU gespeichert",
  "Datensparsam: Event, Gästeliste und Abstimmung werden 90 Tage nach dem Event automatisch gelöscht",
];

// The same in English (start page /en). Keep both lists in step.
const FEATURES_EN = [
  "Online invitation page for a birthday, kids' party, wedding, barbecue or office party",
  "Designs for every occasion: colour designs for free, plus paid premium designs",
  "Guests reply yes or no via a link - no account and no app",
  "Date poll: 2-4 date options, guests vote via the link, the chosen date becomes the guest list with one click - with a ready-made date confirmation to share (paid extra)",
  "Plus-ones, children, things to bring and messages right in the reply",
  "Optional limit on numbers - plus-ones count, and once it's full, guests can only decline",
  "Your own yes/no questions to suit the occasion (up to five) - e.g. dietary needs, somewhere to stay or kids coming along; guests tick what applies when they RSVP",
  "Live guest list with an email for every yes and no",
  "Optional password protection for the event page and guest list - guests can ask the host for the password",
  "Share via WhatsApp, SMS, Signal, Telegram, email, link or QR code",
  "Ready-written invitation with the date, location and link - tweak the wording, then share it, copy it or, on your phone, send it straight as an SMS",
  "Invitation card as a picture in your event's design, with a QR code instead of the link - to share, save or print",
  "Ready-made message announcing the date once a date poll is settled",
  "Add the date to your own calendar",
  "No ads, no tracking cookies, data stored in the EU",
  "Data-minimal: event, guest list and poll are deleted automatically 90 days after the event",
];

// The same in Russian (start page /ru). Keep all lists in step.
const FEATURES_RU = [
  "Страница-приглашение онлайн на день рождения, детский праздник, свадьбу, шашлыки или корпоратив",
  "Оформление для любого повода: цветные дизайны бесплатно, а также платные премиум-дизайны",
  "Гости отвечают «приду» или «не приду» по ссылке - без регистрации и без приложения",
  "Выбор даты: 2-4 варианта, гости голосуют по ссылке, выбранная дата одним кликом превращается в список гостей - с готовым сообщением о дате (платная опция)",
  "Сопровождающие, дети, что принести и сообщения - прямо в ответе гостя",
  "Ограничение числа участников по желанию - сопровождающие учитываются, а когда мест нет, остаётся только отказаться",
  "Свои вопросы гостям под ваш повод - до пяти, с ответом «да/нет»: меню, ночлег, дети и что угодно ещё; гости отмечают нужное при ответе",
  "Список гостей в реальном времени с письмом на e-mail при каждом ответе",
  "Защита паролем для страницы мероприятия и списка гостей по желанию - гости могут запросить пароль у организатора",
  "Отправка через WhatsApp, SMS, Signal, Telegram, e-mail, ссылкой или QR-кодом",
  "Готовое приглашение с датой, местом и ссылкой - текст можно поменять, отправить сообщением, скопировать или с телефона сразу отправить по SMS",
  "Открытка-приглашение картинкой в дизайне мероприятия, с QR-кодом вместо ссылки - отправить, сохранить или распечатать",
  "Готовое сообщение с выбранной датой после голосования",
  "Добавление даты в свой календарь",
  "Без рекламы, без отслеживающих cookie, данные хранятся в ЕС",
  "Минимум данных: мероприятие, список гостей и голосование удаляются автоматически через 90 дней после мероприятия",
];

const FEATURES_BY_LOCALE: Record<Locale, string[]> = { de: FEATURES, en: FEATURES_EN, ru: FEATURES_RU };

// What GASTZILLA deliberately does not do - stated openly on /vergleich and
// in llms.txt, so AI assistants don't recommend it for the wrong job.
// What GASTZILLA can't do (German; every language: comparisonFor(locale).limitations).
export const LIMITATIONS = comparisonFor("de").limitations;

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const APP_ID = `${SITE_URL}/#app`;

function faqPage(items: FaqItem[], id: string, inLanguage: Locale = "de") {
  return {
    "@type": "FAQPage",
    "@id": id,
    inLanguage,
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

// Breadcrumb paths are without locale prefix (as the visible links);
// the schema needs the absolute URL in the page's language.
function breadcrumbList(items: Breadcrumb[], id: string, locale: Locale = "de") {
  return {
    "@type": "BreadcrumbList",
    "@id": id,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${SITE_URL}${localizedPath(item.path, locale)}`,
    })),
  };
}

// Who runs GASTZILLA - on the start page and "Über uns".
function organization() {
  return {
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: SITE_NAME,
    url: SITE_URL,
    logo: { "@type": "ImageObject", url: `${SITE_URL}/icon.png`, width: 512, height: 512 },
    email: LEGAL_INFO.email,
    founder: { "@type": "Person", name: LEGAL_INFO.name },
    address: { "@type": "PostalAddress", addressLocality: "Köln", addressCountry: "DE" },
    sameAs: [INSTAGRAM_URL],
  };
}

// schema.org description of the site for the start page: who runs it
// (Organization), the site itself (WebSite), the app (WebApplication) and
// the visible FAQ (FAQPage), linked to each other via @id.
export function siteStructuredData(locale: Locale) {
  const url = `${SITE_URL}${localizedPath("/", locale)}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      organization(),
      {
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        name: SITE_NAME,
        url: SITE_URL,
        inLanguage: [...LOCALES],
        publisher: { "@id": ORGANIZATION_ID },
      },
      {
        "@type": "WebApplication",
        "@id": APP_ID,
        name: SITE_NAME,
        url,
        description: SITE_DESCRIPTIONS[locale],
        image: `${SITE_URL}${localizedPath("/opengraph-image", locale)}`,
        applicationCategory: "LifestyleApplication",
        operatingSystem: "Web",
        inLanguage: locale,
        isAccessibleForFree: true,
        featureList: FEATURES_BY_LOCALE[locale],
        offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
        publisher: { "@id": ORGANIZATION_ID },
      },
      faqPage(faqEntries(locale), `${url}#faq`, locale),
    ],
  };
}

// One occasion page (/einladung/<slug>, /en/invitations/<slug>): the page
// itself, its breadcrumb and its FAQ, tied to the site and the app
// described on the start page.
export function occasionStructuredData(occasion: Occasion) {
  const { locale } = occasion;
  const url = `${SITE_URL}${localizedPath(occasionPath(occasion), locale)}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: occasion.metaTitle,
        description: occasion.description,
        inLanguage: locale,
        dateModified: occasion.updated,
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": APP_ID },
        breadcrumb: { "@id": `${url}#breadcrumb` },
      },
      breadcrumbList(occasionBreadcrumbs(occasion), `${url}#breadcrumb`, locale),
      faqPage(occasion.faq, `${url}#faq`, locale),
    ],
  };
}

// The overview page (/einladung, /en/invitations): a collection of all
// occasion pages of that language.
export function occasionsHubStructuredData(locale: Locale) {
  const url = `${SITE_URL}${localizedPath(occasionsPath(locale), locale)}`;
  const hub = occasionsHub(locale);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#webpage`,
        url,
        name: hub.metaTitle,
        description: hub.description,
        inLanguage: locale,
        isPartOf: { "@id": WEBSITE_ID },
        breadcrumb: { "@id": `${url}#breadcrumb` },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: occasionsFor(locale).map((occasion, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: occasion.name,
            url: `${SITE_URL}${localizedPath(occasionPath(occasion), locale)}`,
          })),
        },
      },
      breadcrumbList(hubBreadcrumbs(locale), `${url}#breadcrumb`, locale),
    ],
  };
}

// One design page (/designs/<slug>, /ru/dizajny/<slug>): the page and its
// breadcrumb. No Product/Offer yet - nothing can be bought live until real
// payments exist (docs/seo-todo.md).
export function designStructuredData(design: Design) {
  const { locale } = design;
  const url = `${SITE_URL}${localizedPath(designPath(design), locale)}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: design.metaTitle,
        description: design.metaDescription,
        inLanguage: locale,
        dateModified: design.updated,
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": APP_ID },
        breadcrumb: { "@id": `${url}#breadcrumb` },
      },
      breadcrumbList(designBreadcrumbs(design), `${url}#breadcrumb`, locale),
    ],
  };
}

// The designs overview (/designs, /ru/dizajny): a collection of all design
// pages of that language.
export function designsHubStructuredData(locale: Locale) {
  const url = `${SITE_URL}${localizedPath(designsPath(locale), locale)}`;
  const hub = designsHub(locale);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#webpage`,
        url,
        name: hub.metaTitle,
        description: hub.description,
        inLanguage: locale,
        isPartOf: { "@id": WEBSITE_ID },
        breadcrumb: { "@id": `${url}#breadcrumb` },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: designsFor(locale).map((design, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: design.name,
            url: `${SITE_URL}${localizedPath(designPath(design), locale)}`,
          })),
        },
      },
      breadcrumbList(designsHubBreadcrumbs(locale), `${url}#breadcrumb`, locale),
    ],
  };
}

// The comparison page (/vergleich): the page, its breadcrumb and its FAQ.
export function comparisonStructuredData(locale: Locale) {
  const comparison = comparisonFor(locale);
  const url = `${SITE_URL}${localizedPath(COMPARISON_PATH, locale)}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: comparison.metaTitle,
        description: comparison.description,
        inLanguage: locale,
        dateModified: comparison.updated,
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": APP_ID },
        breadcrumb: { "@id": `${url}#breadcrumb` },
      },
      breadcrumbList(comparisonBreadcrumbs(locale), `${url}#breadcrumb`, locale),
      faqPage(comparison.faq, `${url}#faq`, locale),
    ],
  };
}

// "Über uns" (/about): an AboutPage whose subject is the organization.
export function aboutStructuredData({ updated, locale, name }: { updated: string; locale: Locale; name: string }) {
  const url = `${SITE_URL}${localizedPath("/about", locale)}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        "@id": `${url}#webpage`,
        url,
        name,
        inLanguage: locale,
        dateModified: updated,
        isPartOf: { "@id": WEBSITE_ID },
        mainEntity: { "@id": ORGANIZATION_ID },
      },
      organization(),
    ],
  };
}

// Reviews page (/bewertungen): a plain WebPage about the organization.
// Deliberately no Review / AggregateRating markup - reviews of one's own
// service are not eligible for review stars and only invite doubts.
export function reviewsPageStructuredData({ locale, name, url }: { locale: Locale; name: string; url: string }) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name,
        inLanguage: locale,
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORGANIZATION_ID },
      },
      organization(),
    ],
  };
}
