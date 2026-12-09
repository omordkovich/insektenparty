import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { handleStripeEvent } from "@/services/checkout-service";

// Stripe webhook (checkout completed / async payment / expired, refunds).
// The raw body is needed for the signature check. Any answer other than 2xx
// makes Stripe retry the event (for up to 3 days), so a handling error
// answers 500.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) {
    return NextResponse.json({ error: "Stripe webhook is not configured" }, { status: 503 });
  }

  const body = await request.text();
  const signature = request.headers.get("stripe-signature");
  let event: Stripe.Event;
  try {
    if (!signature) throw new Error("No stripe-signature header");
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch (error) {
    console.warn("Stripe webhook with an invalid signature:", error);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    await handleStripeEvent(event);
  } catch (error) {
    console.error(`Stripe webhook ${event.type} (${event.id}) failed:`, error);
    return NextResponse.json({ error: "Webhook handling failed" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
