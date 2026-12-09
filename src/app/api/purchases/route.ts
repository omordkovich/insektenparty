import { apiErrors } from "@/i18n/api-errors";
import { err } from "@/i18n/errors";
import { NextResponse } from "next/server";
import { listMyPurchases } from "@/services/checkout-service";
import { purchase } from "@/services/purchase-service";
import { getRequestClaims } from "@/lib/supabase/request-auth";
import { consentRequiredError } from "@/lib/terms-consent";

// The signed-in user's purchases for "Meine Käufe".
export async function GET() {
  const fail = apiErrors();
  try {
    const claims = await getRequestClaims();
    const userId = claims?.sub;

    if (!userId) {
      return fail(err("signInRequired"), 401);
    }

    return NextResponse.json({ purchases: await listMyPurchases(userId, new Date()) });
  } catch (error) {
    console.error("GET /api/purchases failed:", error);
    return fail(err("purchaseFailed"), 500);
  }
}

export async function POST(request: Request) {
  const fail = apiErrors();
  try {
    const claims = await getRequestClaims();
    const userId = claims?.sub;

    if (!userId) {
      return fail(err("signInRequired"), 401);
    }

    const consentError = consentRequiredError(claims?.user_metadata);
    if (consentError) {
      return fail(consentError, 403);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail(err("invalidRequest"), 400);
    }

    const result = await purchase(userId, body);

    if (!result.ok) {
      return fail(result.error, result.status);
    }

    return NextResponse.json(result.data);
  } catch (error) {
    console.error("POST /api/purchases failed:", error);
    return fail(err("purchaseFailed"), 500);
  }
}
