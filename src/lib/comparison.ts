import type { Locale } from "@/i18n/config";
import type { FaqItem } from "@/lib/faq";
import type { Breadcrumb } from "@/lib/occasions";
import { COMPARISON_EN } from "@/lib/comparison-en";
import { COMPARISON_RU } from "@/lib/comparison-ru";

export type Comparison = {
  /** Breadcrumb and link name of the page. */
  name: string;
  breadcrumbHome: string;
  title: string;
  /** <title>, ends with "- GASTZILLA". */
  metaTitle: string;
  /** Meta description, <= 160 characters. */
  description: string;
  /** Card text on the occasions overview and in llms.txt. */
  teaser: string;
  intro: string[];
  optionsTitle: string;
  options: { name: string; heading: string; points: string[]; note: string }[];
  /** Link text to the date-poll occasion page. */
  pollLink: string;
  limitsTitle: string;
  /** What GASTZILLA can't do - also in llms.txt. */
  limitations: string[];
  faq: FaqItem[];
  /** Shown under the page: comparisons must stay factual and dated. */
  disclaimer: string;
  /** Last real text change (sitemap lastModified, visible date), YYYY-MM-DD. */
  updated: string;
};

// The same path in every language (/vergleich, /en/vergleich, /ru/vergleich).
export const COMPARISON_PATH = "/vergleich";

// /vergleich: when a WhatsApp poll or Doodle is enough and when GASTZILLA
// fits better - for "Doodle Alternative" / "Terminumfrage WhatsApp"
// searches and AI answers to "what should I use for ...". Other services
// are described only by what they are built for, never with feature
// claims we can't check; FAQ questions come from real Google suggestions
// in each language (so the translations ask partly different questions).
// Every language has the same parts (structured-data.test.ts).
const COMPARISON_DE: Comparison = {
  name: "Vergleich",
  breadcrumbHome: "Startseite",
  title: "WhatsApp-Umfrage, Doodle oder GASTZILLA - was passt zu deiner Einladung?",
  metaTitle: "WhatsApp-Umfrage oder Doodle? Der Vergleich - GASTZILLA",
  description:
    "WhatsApp-Umfrage, Doodle oder Einladungsseite? Wann was passt - und wie du Termin, Zusagen, Begleitpersonen und Mitbringsel an einem Ort sammelst.",
  teaser:
    "Wann eine WhatsApp-Umfrage reicht, wann Doodle passt und wann eine Einladungsseite mit Gästeliste die bessere Wahl ist.",
  intro: [
    "Kurz gesagt: Eine WhatsApp-Umfrage reicht für eine schnelle Frage in einer festen Gruppe, Doodle ist auf das Finden eines Termins ausgelegt. GASTZILLA verbindet beides mit einer Gästeliste - erst den Termin abstimmen, dann über denselben Link zu- oder absagen, mit Begleitpersonen, Ankunftszeit und Mitbringseln. Und anders als Umfrage und Terminplaner sieht deine Einladung dabei so aus, wie es zu deinem Anlass passt.",
    "Hier siehst du, wann welches Werkzeug passt - und wo GASTZILLA bewusst aufhört.",
  ],
  optionsTitle: "Wann passt was?",
  options: [
    {
      name: "WhatsApp-Umfrage",
      heading: "Eine WhatsApp-Umfrage reicht, wenn …",
      points: [
        "alle Gäste schon in derselben WhatsApp-Gruppe sind",
        "du nur eine schnelle Frage klären willst, etwa „Freitag oder Samstag?“",
        "dir eine Antwort pro Person genügt - ohne Begleitpersonen, Ankunftszeit oder Mitbringsel",
      ],
      note: "Was danach kommt - wer jemanden mitbringt, wer was mitbringt, wer doch absagt - läuft wieder über einzelne Nachrichten, und die Umfrage rutscht im Chatverlauf nach oben.",
    },
    {
      name: "Doodle",
      heading: "Doodle passt, wenn …",
      points: [
        "es vor allem um den Termin geht, etwa für ein Meeting oder eine Vereinssitzung",
        "mehr als vier Terminvorschläge zur Auswahl stehen sollen",
        "nach der Terminfindung keine Gästeliste mit Zu- und Absagen nötig ist",
      ],
      note: "Doodle ist auf Terminfindung ausgelegt. Begleitpersonen, Ankunftszeiten und Mitbringsel deiner Gäste sammelst du dort nicht in einer Gästeliste.",
    },
    {
      name: "GASTZILLA",
      heading: "GASTZILLA passt, wenn …",
      points: [
        "du zu einer Feier oder einem Treffen einlädst und wissen willst, wer wirklich kommt",
        "deine Einladung zum Anlass passen soll, statt nach Umfrage auszusehen - mit eigener Einladungsseite im passenden Design: Farbdesigns kostenlos, dazu kostenpflichtige Premium-Designs",
        "Gäste Begleitpersonen, Ankunftszeit oder Mitbringsel angeben sollen",
        "du deinen Gästen eigene Fragen stellen willst, passend zum Anlass - etwa nach Essenswunsch, Übernachtung oder Kindern (bis zu fünf Ja/Nein-Fragen, Gäste haken selbst an)",
        "auch Gäste außerhalb deiner Chatgruppe dabei sind - die Einladung geht genauso per SMS oder E-Mail, und sie brauchen nur den Link, kein Konto und keine App",
        "erst der Termin abgestimmt werden soll (zwei bis vier Vorschläge) und die Stimmen danach direkt zur Gästeliste werden",
        "du die Einladung nicht selbst schreiben willst - Titel, Datum, Ort und Link sind schon drin, Anrede und Gruß passt du an",
        "du die Einladung auch als Bild verschicken oder ausdrucken möchtest - als Einladungskarte im passenden Design, mit QR-Code statt Link",
        "du bei jeder Zu- oder Absage eine E-Mail bekommen möchtest, statt im Chat nachzuzählen",
        "dir Privatsphäre wichtig ist - werbefrei, ohne Tracking-Cookies, Daten in der EU gespeichert, auf Wunsch mit Passwort",
      ],
      note: "Als Gastgeber legst du ein kostenloses Konto an. Dein erstes Event mit festem Termin ist kostenlos, die Terminabstimmung ist ein kostenpflichtiges Extra.",
    },
  ],
  pollLink: "So funktioniert die Terminabstimmung mit GASTZILLA →",
  limitsTitle: "Was GASTZILLA nicht kann",
  limitations: [
    "Keine Tickets, kein Bezahlen und keine Kostenteilung - GASTZILLA sammelt nur Zu- und Absagen",
    "Keine Tisch- oder Platzreservierung und kein Sitzplan",
    "Keine automatischen Erinnerungen an Gäste - Neuigkeiten teilst du selbst per Link",
    "Keine wiederkehrenden Termine - jedes Treffen ist ein eigenes Event",
    "Keine Team-Konten - ein Event verwaltet, wer es angelegt hat",
  ],
  faq: [
    {
      question: "Kann man eine Terminumfrage per WhatsApp machen?",
      answer:
        "Ja, auf zwei Wegen: als WhatsApp-Umfrage direkt in der Gruppe oder als Link zu einer Terminabstimmung, den du in den Chat schickst. Bei GASTZILLA stimmen über den Link auch Gäste ab, die nicht in der Gruppe sind - und sobald der Termin feststeht, sagen sie über denselben Link zu.",
    },
    {
      question: "Kann man eine Einladung mit Terminabstimmung kostenlos erstellen?",
      answer:
        "Mit einer WhatsApp-Umfrage ja - bei GASTZILLA ist die Terminabstimmung ein kostenpflichtiges Extra. Kostenlos ist dort dein erstes Event mit festem Termin, mit Gästeliste und fertigem Einladungstext. Premium-Designs sind ebenfalls kostenpflichtig, weitere Events kannst du dazukaufen.",
    },
    {
      question: "Muss man sich für eine Terminabstimmung anmelden?",
      answer:
        "Bei GASTZILLA nur du als Gastgeber, mit einem kostenlosen Konto. Deine Gäste stimmen über den Link ab - ohne Anmeldung und ohne App.",
    },
    {
      question: "Kann man eine Terminumfrage nachträglich ändern?",
      answer:
        "Bei GASTZILLA ja: Fehlt ein Termin, fügst du ihn später hinzu (bis zu vier insgesamt), und die bisherigen Stimmen bleiben erhalten. Deine Gäste können ihre Stimme ändern oder löschen, bis du den Termin festlegst.",
    },
    {
      question: "Wann ist GASTZILLA nicht das Richtige?",
      answer:
        "Wenn du Tickets verkaufen, Geld einsammeln, Plätze reservieren oder einen Sitzplan erstellen willst. GASTZILLA sammelt Zu- und Absagen - für Bezahlung und Reservierungen brauchst du ein anderes Werkzeug.",
    },
  ],
  disclaimer:
    "Stand: Oktober 2026. WhatsApp ist eine Marke der WhatsApp LLC, Doodle eine Marke der Doodle AG. Angaben zu anderen Diensten ohne Gewähr - ihre Funktionen können sich ändern.",
  updated: "2026-12-16",
};

const COMPARISONS: Record<Locale, Comparison> = { de: COMPARISON_DE, en: COMPARISON_EN, ru: COMPARISON_RU };

export function comparisonFor(locale: Locale): Comparison {
  return COMPARISONS[locale];
}

// Paths without locale prefix - the breadcrumb builder adds it.
export function comparisonBreadcrumbs(locale: Locale): Breadcrumb[] {
  const comparison = comparisonFor(locale);
  return [
    { name: comparison.breadcrumbHome, path: "/" },
    { name: comparison.name, path: COMPARISON_PATH },
  ];
}
