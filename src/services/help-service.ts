// Help chat: answers a signed-in user's free-text question with the AI,
// within the daily limits. Never stores or logs the question.
import { z } from "zod";
import { LOCALES } from "@/i18n/config";
import { err, type ErrorMessage } from "@/i18n/errors";
import { cloudflareAiConfigured, runCloudflareChat } from "@/lib/cloudflare-ai";
import { HELP_MAX_QUESTION } from "@/lib/help-knowledge";
import { buildHelpMessages, parseHelpReply } from "@/lib/help-prompt";
import { incrementHelpUsage, totalHelpUsage } from "@/repositories/help-usage-repository";

export const HELP_DAILY_LIMIT_PER_USER = 20;
// Provisional: keeps the questions (roughly - checked before counting, so
// parallel requests can pass it by a few) within Cloudflare's free 10,000
// neurons a day; beyond them Cloudflare refuses instead of charging. Set
// from measured neurons per question once the account exists.
export const HELP_DAILY_LIMIT_TOTAL = 150;
export const HELP_TIMEOUT_MS = 15_000;

export type HelpAskResult =
  | { canHelp: true; answer: string }
  | { canHelp: false; reason: "unknown" | "limit" | "error" | "unavailable" };

const askSchema = z.object({
  question: z.string().trim().min(1).max(HELP_MAX_QUESTION),
  locale: z.enum(LOCALES),
});

export async function askHelp(
  userId: string,
  body: unknown,
  today: string,
): Promise<{ ok: true; data: HelpAskResult } | { ok: false; error: ErrorMessage; status: 400 }> {
  const parsed = askSchema.safeParse(body);
  if (!parsed.success) return { ok: false, error: err("invalidRequest"), status: 400 };
  const { question, locale } = parsed.data;

  if (!cloudflareAiConfigured()) return { ok: true, data: { canHelp: false, reason: "unavailable" } };

  try {
    if ((await totalHelpUsage(today, HELP_DAILY_LIMIT_PER_USER)) >= HELP_DAILY_LIMIT_TOTAL) {
      return { ok: true, data: { canHelp: false, reason: "limit" } };
    }
    if ((await incrementHelpUsage(userId, today)) > HELP_DAILY_LIMIT_PER_USER) {
      return { ok: true, data: { canHelp: false, reason: "limit" } };
    }
    const raw = await runCloudflareChat(buildHelpMessages(locale, question), AbortSignal.timeout(HELP_TIMEOUT_MS));
    const reply = parseHelpReply(raw);
    return { ok: true, data: reply.canHelp ? reply : { canHelp: false, reason: "unknown" } };
  } catch (error) {
    // Only the kind of failure - never the question.
    const kind = error instanceof Error ? `${error.name}: ${error.message}` : "unknown error";
    console.error("help ask failed:", kind);
    return { ok: true, data: { canHelp: false, reason: "error" } };
  }
}
