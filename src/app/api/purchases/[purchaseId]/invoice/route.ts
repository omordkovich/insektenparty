import { apiErrors } from "@/i18n/api-errors";
import { err } from "@/i18n/errors";
import { NextResponse } from "next/server";
import { getRequestClaims } from "@/lib/supabase/request-auth";
import { getPurchaseInvoiceUrl } from "@/services/checkout-service";

type RouteContext = {
  params: Promise<{ purchaseId: string }>;
};

// "Rechnung" in Meine Käufe: the link to the Stripe invoice page of the
// buyer's own purchase (fetched fresh from Stripe, so never cached).
export async function GET(_request: Request, context: RouteContext) {
  const fail = apiErrors();
  try {
    const { purchaseId } = await context.params;

    const claims = await getRequestClaims();
    const userId = claims?.sub;

    if (!userId) {
      return fail(err("signInRequired"), 401);
    }

    const result = await getPurchaseInvoiceUrl(userId, purchaseId);
    if (!result.ok) {
      return fail(result.error, result.status);
    }

    return NextResponse.json(result.data, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("GET /api/purchases/[purchaseId]/invoice failed:", error);
    return fail(err("invoiceFailed"), 500);
  }
}
