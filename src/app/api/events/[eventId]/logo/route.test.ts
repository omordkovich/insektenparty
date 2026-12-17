import { beforeEach, describe, expect, it, vi } from "vitest";

const { getRequestClaims, uploadEventLogo } = vi.hoisted(() => ({
  getRequestClaims: vi.fn(),
  uploadEventLogo: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("@/lib/supabase/request-auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/supabase/request-auth")>()),
  getRequestClaims,
}));
vi.mock("@/repositories/event-repository", () => ({ getEventLanguage: async () => "de" }));
vi.mock("@/services/event-logo-service", () => ({ uploadEventLogo, removeEventLogo: vi.fn() }));

import { POST } from "./route";

const EVENT_ID = "11111111-1111-4111-8111-111111111111";

function call(headers: Record<string, string>) {
  const form = new FormData();
  form.set("file", new Blob([new Uint8Array([1, 2, 3])]), "logo.png");
  form.set("rightsConfirmed", "true");
  return POST(
    new Request(`http://localhost:3000/api/events/${EVENT_ID}/logo`, { method: "POST", headers, body: form }),
    { params: Promise.resolve({ eventId: EVENT_ID }) },
  );
}

describe("POST /api/events/[eventId]/logo CSRF guard", () => {
  beforeEach(() => {
    getRequestClaims.mockReset().mockResolvedValue({ sub: "u1" });
    uploadEventLogo.mockReset().mockResolvedValue({ ok: true, data: { logoUrl: "https://x/y.webp" } });
  });

  it("refuses a cross-site request with 403 before anything happens", async () => {
    const response = await call({ "sec-fetch-site": "cross-site", origin: "https://evil.example" });
    expect(response.status).toBe(403);
    expect(uploadEventLogo).not.toHaveBeenCalled();
  });

  it("accepts a same-origin request", async () => {
    const response = await call({ "sec-fetch-site": "same-origin", origin: "http://localhost:3000" });
    expect(response.status).toBe(200);
    expect(uploadEventLogo).toHaveBeenCalled();
  });

  it("accepts a bearer request even with a foreign Origin (mobile app)", async () => {
    const response = await call({ authorization: "Bearer abc.def", origin: "https://evil.example" });
    expect(response.status).toBe(200);
  });
});
