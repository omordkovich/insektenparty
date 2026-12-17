import { apiErrors } from "@/i18n/api-errors";
import { err } from "@/i18n/errors";
import { NextResponse } from "next/server";
import { getRequestUserId } from "@/lib/supabase/request-auth";
import { isUuid } from "@/lib/validation";
import { submitLogoReport } from "@/services/logo-report-service";

type RouteContext = {
  params: Promise<{ eventId: string }>;
};

// "Verstoß melden": JSON { target, reason, details, name, email, goodFaith,
// recaptchaToken }, target = logo | texts | guests | other. No login needed -
// every visitor of the event info page may report. Signed in (cookie or bearer
// token): name and e-mail come from the account and no reCAPTCHA is needed;
// otherwise the service checks the reCAPTCHA.
export async function POST(request: Request, context: RouteContext) {
  const fail = apiErrors(context);
  try {
    const { eventId } = await context.params;
    if (!isUuid(eventId)) {
      return fail(err("invalidEventId"), 400);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail(err("invalidRequest"), 400);
    }

    const result = await submitLogoReport(eventId, body, await getRequestUserId());
    if (!result.ok) {
      return fail(result.error, result.status);
    }
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("POST /api/events/[eventId]/logo/report failed:", error);
    return fail(err("logoReportFailed"), 500);
  }
}
