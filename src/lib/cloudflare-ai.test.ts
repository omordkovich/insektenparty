import { afterEach, describe, expect, it, vi } from "vitest";
import { cloudflareAiConfigured, HELP_MODEL, runCloudflareChat } from "./cloudflare-ai";

const MESSAGES = [{ role: "user" as const, content: "Hallo" }];

function stubEnv(accountId: string | undefined, token: string | undefined) {
  vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", accountId as string);
  vi.stubEnv("CLOUDFLARE_AI_TOKEN", token as string);
}

describe("cloudflare-ai", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("is configured only with account id and token", () => {
    stubEnv("acc", "tok");
    expect(cloudflareAiConfigured()).toBe(true);
    stubEnv("acc", "");
    expect(cloudflareAiConfigured()).toBe(false);
    stubEnv("", "tok");
    expect(cloudflareAiConfigured()).toBe(false);
  });

  it("calls the Workers AI REST endpoint and returns result.response", async () => {
    stubEnv("acc", "tok");
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ success: true, result: { response: '{"canHelp":true,"answer":"Ja"}' } })),
    );
    vi.stubGlobal("fetch", fetchMock);
    const signal = new AbortController().signal;
    expect(await runCloudflareChat(MESSAGES, signal)).toBe('{"canHelp":true,"answer":"Ja"}');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://api.cloudflare.com/client/v4/accounts/acc/ai/run/${HELP_MODEL}`);
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect(JSON.parse(init.body as string).messages).toEqual(MESSAGES);
    expect(init.signal).toBe(signal);
  });

  it("throws on an HTTP error such as 429 (free allowance used up)", async () => {
    stubEnv("acc", "tok");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 429 })));
    await expect(runCloudflareChat(MESSAGES, new AbortController().signal)).rejects.toThrow("429");
  });

  it("throws when Cloudflare reports success: false", async () => {
    stubEnv("acc", "tok");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ success: false, errors: [] }))));
    await expect(runCloudflareChat(MESSAGES, new AbortController().signal)).rejects.toThrow();
  });
});
