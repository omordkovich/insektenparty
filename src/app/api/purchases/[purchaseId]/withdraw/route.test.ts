import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/request-auth", () => ({
  getRequestClaims: vi.fn(async () => ({ sub: "user-1" })),
}));
vi.mock("@/i18n/api-errors", async () => {
  const { NextResponse } = await import("next/server");
  return {
    apiErrors: () => async (error: { key: string }, status: number) => NextResponse.json({ error: error.key }, { status }),
  };
});
vi.mock("@/services/checkout-service", () => ({
  withdrawPurchase: vi.fn(async (_userId: string, _purchaseId: string, _now: Date, reason?: unknown) =>
    reason !== undefined && reason !== null && reason !== "not_working"
      ? { ok: false, status: 400, error: { key: "invalidRequest" } }
      : { ok: true, data: { id: "purchase-1" } },
  ),
}));

const { POST } = await import("./route");
const { withdrawPurchase } = await import("@/services/checkout-service");
const { getRequestClaims } = await import("@/lib/supabase/request-auth");

const PURCHASE_ID = "0b5c1f0e-6a43-4a35-9d3b-2f8f6f1d3c11";

function call(body?: string) {
  const request = new Request(`http://localhost:3000/api/purchases/${PURCHASE_ID}/withdraw`, {
    method: "POST",
    ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body }),
  });
  return POST(request, { params: Promise.resolve({ purchaseId: PURCHASE_ID }) });
}

afterEach(() => {
  vi.clearAllMocks();
  vi.mocked(getRequestClaims).mockResolvedValue({ sub: "user-1" } as never);
});

describe("POST /api/purchases/[purchaseId]/withdraw", () => {
  it("401 without a login, nothing withdrawn", async () => {
    vi.mocked(getRequestClaims).mockResolvedValue(null as never);
    expect((await call()).status).toBe(401);
    expect(withdrawPurchase).not.toHaveBeenCalled();
  });

  it("withdraws without a reason when there is no body", async () => {
    const response = await call();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ purchase: { id: "purchase-1" } });
    expect(withdrawPurchase).toHaveBeenCalledWith("user-1", PURCHASE_ID, expect.any(Date), undefined);
  });

  it.each(["{}", '{"reason":null}'])("withdraws without a reason for the body %s", async (body) => {
    expect((await call(body)).status).toBe(200);
    expect(withdrawPurchase).toHaveBeenCalledTimes(1);
    expect(vi.mocked(withdrawPurchase).mock.calls[0][3] ?? null).toBeNull();
  });

  it("passes a known reason on", async () => {
    expect((await call('{"reason":"not_working"}')).status).toBe(200);
    expect(withdrawPurchase).toHaveBeenCalledWith("user-1", PURCHASE_ID, expect.any(Date), "not_working");
  });

  it.each(["{bad", "[]", '"x"', "null"])("400 for the body %s, service not called", async (body) => {
    expect((await call(body)).status).toBe(400);
    expect(withdrawPurchase).not.toHaveBeenCalled();
  });

  it("400 for an unknown reason (the service decides)", async () => {
    const response = await call('{"reason":"x"}');
    expect(response.status).toBe(400);
    expect(withdrawPurchase).toHaveBeenCalledWith("user-1", PURCHASE_ID, expect.any(Date), "x");
  });
});
