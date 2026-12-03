// What the help chat shows after asking /api/help/ask: the AI's answer, or
// the mail path with a reason. Anything unexpected falls back to the mail
// path - a visitor is never left without a way to reach us.
export type HelpMailReason = "unknown" | "limit" | "error" | "unavailable" | "signedOut";

export type HelpReplyView = { kind: "answer"; answer: string } | { kind: "mail"; reason: HelpMailReason };

const SERVER_REASONS: readonly HelpMailReason[] = ["unknown", "limit", "error", "unavailable"];

export function helpReplyView(status: number, body: unknown): HelpReplyView {
  if (status === 401) return { kind: "mail", reason: "signedOut" };
  if (status !== 200 || !body || typeof body !== "object") return { kind: "mail", reason: "error" };
  const { canHelp, answer, reason } = body as { canHelp?: unknown; answer?: unknown; reason?: unknown };
  if (canHelp === true && typeof answer === "string" && answer.trim() !== "") return { kind: "answer", answer };
  const known = SERVER_REASONS.find((value) => value === reason);
  return { kind: "mail", reason: known ?? "error" };
}
