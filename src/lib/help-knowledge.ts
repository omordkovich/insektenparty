// Knowledge base of the help chat (docs/superpowers/specs/2026-11-27-hilfe-chat-design.md).
// Feeds the chat's question catalogue, the help page (/hilfe) and the AI
// prompt - the AI may answer only from these texts.
//
// MAINTENANCE: a new or changed feature of the site must be added to all
// three help-topics-*.ts files (same ids, same order - help-knowledge.test.ts
// checks it). The topics "buy-extras" and "refund" say that payment is coming
// soon: adapt them when Stripe goes live.
import type { Locale } from "@/i18n/config";
import { FAQ_IDS, faqEntries } from "./faq";
import { HELP_TOPICS_DE } from "./help-topics-de";
import { HELP_TOPICS_EN } from "./help-topics-en";
import { HELP_TOPICS_RU } from "./help-topics-ru";

export type HelpTopic = { id: string; question: string; answer: string; inCatalog: boolean };

export type HelpTopicSource = {
  id: string;
  question: string;
  /** A function for texts that contain prices (formatted per language). */
  answer: string | ((locale: Locale) => string);
  inCatalog: boolean;
};

/** Longest free-text question (characters) - chat field and server check. */
export const HELP_MAX_QUESTION = 500;

// Start-page FAQ entries that also appear in the catalogue.
const FAQ_IN_CATALOG: readonly string[] = ["free"];

const EXTRA_TOPICS: Record<Locale, HelpTopicSource[]> = {
  de: HELP_TOPICS_DE,
  en: HELP_TOPICS_EN,
  ru: HELP_TOPICS_RU,
};

export function helpTopics(locale: Locale): HelpTopic[] {
  const faq = faqEntries(locale).map((item, index) => ({
    id: FAQ_IDS[index],
    question: item.question,
    answer: item.answer,
    inCatalog: FAQ_IN_CATALOG.includes(FAQ_IDS[index]),
  }));
  const extra = EXTRA_TOPICS[locale].map((topic) => ({
    id: topic.id,
    question: topic.question,
    answer: typeof topic.answer === "function" ? topic.answer(locale) : topic.answer,
    inCatalog: topic.inCatalog,
  }));
  return [...faq, ...extra];
}

export function catalogTopics(locale: Locale): HelpTopic[] {
  return helpTopics(locale).filter((topic) => topic.inCatalog);
}

export function knowledgeBaseText(locale: Locale): string {
  return helpTopics(locale)
    .map((topic) => `### ${topic.question}\n\n${topic.answer}`)
    .join("\n\n");
}
