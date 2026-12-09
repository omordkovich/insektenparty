import Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const stripe = new Stripe("sk_test_dummy");
const SECRET = "whsec_test_secret";

vi.mock("@/lib/stripe", () => ({ getStripe: vi.fn(() => stripe) }));
vi.mock("@/services/checkout-service", () => ({ handleStripeEvent: vi.fn(async () => undefined) }));

const { POST } = await import("./route");
const { handleStripeEvent } = await import("@/services/checkout-service");
const { getStripe } = await import("@/lib/stripe");

const payload = JSON.stringify({
  id: "evt_1",
  object: "event",
  type: "checkout.session.completed",
  data: { object: { id: "cs_test_1", object: "checkout.session" } },
});

function call(signature: string | null, body = payload) {
  const headers = new Headers({ "content-type": "application/json" });
  if (signature !== null) headers.set("stripe-signature", signature);
  return POST(new Request("http://localhost:3000/api/stripe/webhook", { method: "POST", headers, body }));
}

const validSignature = () => stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET });

describe("POST /api/stripe/webhook", () => {
  beforeEach(() => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    vi.mocked(getStripe).mockReturnValue(stripe);
  });

  it("handles a correctly signed event", async () => {
    const response = await call(validSignature());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ received: true });
    expect(handleStripeEvent).toHaveBeenCalledWith(
      expect.objectContaining({ id: "evt_1", type: "checkout.session.completed" }),
    );
  });

  it("400 for a wrong or missing signature", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const wrong = stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_other" });
    expect((await call(wrong)).status).toBe(400);
    expect((await call(null)).status).toBe(400);
    expect((await call(validSignature(), payload.replace("evt_1", "evt_2"))).status).toBe(400);
    expect(handleStripeEvent).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("500 when handling fails, so Stripe retries", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(handleStripeEvent).mockRejectedValueOnce(new Error("db down"));
    expect((await call(validSignature())).status).toBe(500);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("503 without Stripe or webhook secret", async () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    expect((await call(validSignature())).status).toBe(503);
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", SECRET);
    vi.mocked(getStripe).mockReturnValue(null);
    expect((await call(validSignature())).status).toBe(503);
    expect(handleStripeEvent).not.toHaveBeenCalled();
  });
});
