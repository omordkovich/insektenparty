import { NextResponse } from "next/server";
import { errorResponse } from "@/i18n/api-errors";
import { err } from "@/i18n/errors";
import { decideLogoReport } from "@/services/logo-report-service";

// Decision on the review page (German only): JSON { token, action, reason?,
// removedNote? } with action = remove (logo only) | resolve (all other
// targets, needs removedNote = what was removed) | reject.
// POST only - the link in the admin mail just opens that page.
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("de", err("invalidRequest"), 400);
  }
  try {
    const result = await decideLogoReport(body);
    if (!result.ok) return errorResponse("de", result.error, result.status);
    return NextResponse.json({ result: result.result });
  } catch (error) {
    console.error("POST /api/logo-reports/moderate failed:", error);
    return errorResponse("de", err("invalidInput"), 500);
  }
}
