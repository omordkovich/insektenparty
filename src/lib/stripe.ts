import Stripe from "stripe";
import { isLiveStripeKey } from "@/lib/payments";

let client: Stripe | null = null;

// One client per process; null when no secret key is configured.
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  client ??= new Stripe(key);
  return client;
}

export function stripeLivemode(): boolean {
  return isLiveStripeKey(process.env.STRIPE_SECRET_KEY);
}
