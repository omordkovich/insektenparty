import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { apiErrors } from "@/i18n/api-errors";
import { err } from "@/i18n/errors";
import { cookieLocale } from "@/i18n/request-locale";
import { getRequestClaims } from "@/lib/supabase/request-auth";
import { consentRequiredError } from "@/lib/terms-consent";
import { startCheckout } from "@/services/checkout-service";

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

    const locale = cookieLocale({ cookies: await cookies(), headers: await headers() });
    const email = typeof claims?.email === "string" && claims.email ? claims.email : null;
    // Where Stripe sends the buyer back to (only the site or local dev is used).
    const result = await startCheckout({ id: userId, email }, body, locale, new URL(request.url).origin);

    if (!result.ok) {
      return fail(result.error, result.status);
    }

    return NextResponse.json(result.data);
  } catch (error) {
    console.error("POST /api/checkout failed:", error);
    return fail(err("purchaseFailed"), 500);
  }
}
