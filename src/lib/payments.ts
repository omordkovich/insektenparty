export type PaymentMode = "stripe" | "dummy" | "off";

// Secret (sk_) and restricted (rk_) keys both come as live and test keys.
export function isLiveStripeKey(key: string | undefined): boolean {
  return key?.startsWith("sk_live_") === true || key?.startsWith("rk_live_") === true;
}

let testKeyWarned = false;

// A Stripe secret key means real payments. Without it, PAYMENTS_DUMMY=true
// switches on dummy purchases: they write the ledger row (source "dummy")
// without charging anything. Neither set: payments are off. A test key on
// the production deployment switches payments off as well (nobody could
// pay with real money; test purchases would unlock for free).
export function paymentMode(): PaymentMode {
  const key = process.env.STRIPE_SECRET_KEY;
  if (key) {
    if (process.env.VERCEL_ENV === "production" && !isLiveStripeKey(key)) {
      if (!testKeyWarned) {
        testKeyWarned = true;
        console.error("Stripe test key on production - payments disabled");
      }
      return "off";
    }
    return "stripe";
  }
  return process.env.PAYMENTS_DUMMY === "true" ? "dummy" : "off";
}

export function isDummyPaymentEnabled(): boolean {
  return paymentMode() === "dummy";
}
