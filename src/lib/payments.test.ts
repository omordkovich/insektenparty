import { afterEach, describe, expect, it, vi } from "vitest";
import { isDummyPaymentEnabled, isLiveStripeKey, paymentMode } from "@/lib/payments";
import { stripeLivemode } from "@/lib/stripe";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("paymentMode", () => {
  it("is stripe with a secret key, even when PAYMENTS_DUMMY is set", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    vi.stubEnv("PAYMENTS_DUMMY", "true");
    expect(paymentMode()).toBe("stripe");
    expect(isDummyPaymentEnabled()).toBe(false);
  });

  it("is dummy without a key and PAYMENTS_DUMMY=true", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    vi.stubEnv("PAYMENTS_DUMMY", "true");
    expect(paymentMode()).toBe("dummy");
    expect(isDummyPaymentEnabled()).toBe(true);
  });

  it("is off with neither", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    vi.stubEnv("PAYMENTS_DUMMY", "");
    expect(paymentMode()).toBe("off");
  });

  it("is stripe with a live key on production", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_x");
    expect(paymentMode()).toBe("stripe");
    vi.stubEnv("STRIPE_SECRET_KEY", "rk_live_x");
    expect(paymentMode()).toBe("stripe");
  });

  it("is stripe with a test key outside production", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    expect(paymentMode()).toBe("stripe");
  });

  it("is off with a test key on production and logs that once", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    vi.stubEnv("PAYMENTS_DUMMY", "true");
    expect(paymentMode()).toBe("off");
    expect(paymentMode()).toBe("off");
    expect(isDummyPaymentEnabled()).toBe(false);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith("Stripe test key on production - payments disabled");
  });
});

describe("isLiveStripeKey", () => {
  it("is true for secret and restricted live keys only", () => {
    expect(isLiveStripeKey("sk_live_x")).toBe(true);
    expect(isLiveStripeKey("rk_live_x")).toBe(true);
    expect(isLiveStripeKey("sk_test_x")).toBe(false);
    expect(isLiveStripeKey("rk_test_x")).toBe(false);
    expect(isLiveStripeKey(undefined)).toBe(false);
  });
});

describe("stripeLivemode", () => {
  it("is true only for live keys", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_x");
    expect(stripeLivemode()).toBe(true);
    vi.stubEnv("STRIPE_SECRET_KEY", "rk_live_x");
    expect(stripeLivemode()).toBe(true);
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    expect(stripeLivemode()).toBe(false);
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    expect(stripeLivemode()).toBe(false);
  });
});
