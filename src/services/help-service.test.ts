import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/cloudflare-ai", () => ({
  cloudflareAiConfigured: vi.fn(() => true),
  runCloudflareChat: vi.fn(async () => ({ canHelp: true, answer: "So geht's." })),
}));
vi.mock("@/repositories/help-usage-repository", () => ({
  incrementHelpUsage: vi.fn(async () => 1),
  totalHelpUsage: vi.fn(async () => 0),
}));

const { askHelp, HELP_DAILY_LIMIT_PER_USER, HELP_DAILY_LIMIT_TOTAL } = await import("@/services/help-service");
const { cloudflareAiConfigured, runCloudflareChat } = await import("@/lib/cloudflare-ai");
const { incrementHelpUsage, totalHelpUsage } = await import("@/repositories/help-usage-repository");

const Q = { question: "Wie lade ich Gäste ein?", locale: "de" };
const D = "2026-11-27";

async function data(body: unknown = Q) {
  const result = await askHelp("u1", body, D);
  if (!result.ok) throw new Error("expected ok");
  return result.data;
}

describe("askHelp", () => {
  beforeEach(() => {
    vi.mocked(cloudflareAiConfigured).mockReset().mockReturnValue(true);
    vi.mocked(runCloudflareChat).mockReset().mockResolvedValue({ canHelp: true, answer: "So geht's." });
    vi.mocked(incrementHelpUsage).mockReset().mockResolvedValue(1);
    vi.mocked(totalHelpUsage).mockReset().mockResolvedValue(0);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("uses the limits from the spec", () => {
    expect(HELP_DAILY_LIMIT_PER_USER).toBe(20);
    expect(HELP_DAILY_LIMIT_TOTAL).toBe(150);
  });

  it("rejects an empty, too long or unknown-language question", async () => {
    expect((await askHelp("u1", { question: "   ", locale: "de" }, D)).ok).toBe(false);
    expect((await askHelp("u1", { question: "x".repeat(501), locale: "de" }, D)).ok).toBe(false);
    expect((await askHelp("u1", { question: "Hallo", locale: "fr" }, D)).ok).toBe(false);
    expect((await askHelp("u1", null, D)).ok).toBe(false);
    expect(runCloudflareChat).not.toHaveBeenCalled();
  });

  it("accepts exactly 500 characters", async () => {
    expect((await askHelp("u1", { question: "x".repeat(500), locale: "de" }, D)).ok).toBe(true);
  });

  it("is unavailable without Cloudflare config and counts nothing", async () => {
    vi.mocked(cloudflareAiConfigured).mockReturnValue(false);
    expect(await data()).toEqual({ canHelp: false, reason: "unavailable" });
    expect(incrementHelpUsage).not.toHaveBeenCalled();
  });

  it("stops at the 21st question of a user without calling Cloudflare", async () => {
    vi.mocked(incrementHelpUsage).mockResolvedValue(21);
    expect(await data()).toEqual({ canHelp: false, reason: "limit" });
    expect(runCloudflareChat).not.toHaveBeenCalled();
  });

  it("allows the 20th question", async () => {
    vi.mocked(incrementHelpUsage).mockResolvedValue(20);
    expect(await data()).toEqual({ canHelp: true, answer: "So geht's." });
  });

  it("stops when the global daily limit is reached, before counting", async () => {
    vi.mocked(totalHelpUsage).mockResolvedValue(150);
    expect(await data()).toEqual({ canHelp: false, reason: "limit" });
    expect(incrementHelpUsage).not.toHaveBeenCalled();
  });

  it("counts each user at most up to the per-user limit towards the global total", async () => {
    await data();
    expect(totalHelpUsage).toHaveBeenCalledWith(D, HELP_DAILY_LIMIT_PER_USER);
  });

  it("counts the question for the user on that day", async () => {
    await data();
    expect(incrementHelpUsage).toHaveBeenCalledWith("u1", D);
  });

  it("sends the trimmed question in the page language", async () => {
    await data({ question: "  Wie geht das?  ", locale: "en" });
    const [messages] = vi.mocked(runCloudflareChat).mock.calls[0];
    expect(messages[1]).toEqual({ role: "user", content: "Wie geht das?" });
    expect(messages[0].content).toContain("British English");
  });

  it("maps model 'cannot help' to unknown", async () => {
    vi.mocked(runCloudflareChat).mockResolvedValue({ canHelp: false, answer: "" });
    expect(await data()).toEqual({ canHelp: false, reason: "unknown" });
  });

  it.each([new DOMException("t", "TimeoutError"), new Error("HTTP 429")])("maps %s to error", async (error) => {
    vi.mocked(runCloudflareChat).mockRejectedValue(error);
    expect(await data()).toEqual({ canHelp: false, reason: "error" });
  });

  it("maps a failing counter to error", async () => {
    vi.mocked(incrementHelpUsage).mockRejectedValue(new Error("db down"));
    expect(await data()).toEqual({ canHelp: false, reason: "error" });
  });

  it("never logs the question", async () => {
    vi.mocked(runCloudflareChat).mockRejectedValue(new Error("boom"));
    await askHelp("u1", { question: "GEHEIM-123", locale: "de" }, D);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("GEHEIM-123");
  });
});
