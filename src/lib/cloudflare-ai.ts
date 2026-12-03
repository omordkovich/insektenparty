// Cloudflare Workers AI over its REST API (help chat). Server only: the
// token must never reach the browser. Without CLOUDFLARE_ACCOUNT_ID and
// CLOUDFLARE_AI_TOKEN the help chat offers only the mail path.
import type { ChatMessage } from "./help-prompt";

// Provisional - checked against the current model catalogue and measured
// (neurons per question) once the Cloudflare account exists.
export const HELP_MODEL = "@cf/meta/llama-3.1-8b-instruct-fast";

export function cloudflareAiConfigured(): boolean {
  return Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_AI_TOKEN);
}

// Returns the model's `result.response` (a string, or an object in JSON
// mode). Throws on HTTP errors (e.g. 429 when the free allowance is used up)
// and on `success: false`.
export async function runCloudflareChat(messages: ChatMessage[], signal: AbortSignal): Promise<unknown> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${HELP_MODEL}`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.CLOUDFLARE_AI_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messages,
      max_tokens: 400,
      temperature: 0.2,
      response_format: { type: "json_object" },
    }),
    signal,
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Cloudflare AI HTTP ${response.status}`);
  const data = (await response.json()) as { success?: boolean; result?: { response?: unknown } };
  if (data.success !== true) throw new Error("Cloudflare AI success: false");
  return data.result?.response;
}
