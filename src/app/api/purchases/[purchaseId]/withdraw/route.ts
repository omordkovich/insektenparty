import { apiErrors } from "@/i18n/api-errors";
import { err } from "@/i18n/errors";
import { NextResponse } from "next/server";
import { getRequestClaims } from "@/lib/supabase/request-auth";
import { withdrawPurchase } from "@/services/checkout-service";

type RouteContext = {
  params: Promise<{ purchaseId: string }>;
};

// "Vertrag widerrufen" in Meine Käufe: the buyer withdraws from their own
// paid purchase within 14 days. The optional JSON body { reason } names a
// reason (see WithdrawalReason); no body, {} or reason null = none, anything
// else invalid is a 400. Answers with the updated purchase.
export async function POST(request: Request, context: RouteContext) {
  const fail = apiErrors();
  try {
    const { purchaseId } = await context.params;

    const claims = await getRequestClaims();
    const userId = claims?.sub;

    if (!userId) {
      return fail(err("signInRequired"), 401);
    }

    // Only a body that is present counts: an empty one means no reason.
    const rawBody = await request.text();
    let reason: unknown;
    if (rawBody.trim() !== "") {
      let body: unknown;
      try {
        body = JSON.parse(rawBody);
      } catch {
        return fail(err("invalidRequest"), 400);
      }
      if (typeof body !== "object" || body === null || Array.isArray(body)) {
        return fail(err("invalidRequest"), 400);
      }
      reason = (body as { reason?: unknown }).reason;
    }

    const result = await withdrawPurchase(userId, purchaseId, new Date(), reason);
    if (!result.ok) {
      return fail(result.error, result.status);
    }

    return NextResponse.json({ purchase: result.data });
  } catch (error) {
    console.error("POST /api/purchases/[purchaseId]/withdraw failed:", error);
    return fail(err("purchaseFailed"), 500);
  }
}
