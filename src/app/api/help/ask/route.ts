import { NextResponse } from "next/server";
import { apiErrors } from "@/i18n/api-errors";
import { err } from "@/i18n/errors";
import { todayInBerlin } from "@/lib/date-poll";
import { createClient } from "@/lib/supabase/server";
import { askHelp } from "@/services/help-service";

// Help chat: AI answer to a signed-in user's free-text question. No AGB
// consent check on purpose - help must work even when consent is outdated.
export async function POST(request: Request) {
  const fail = apiErrors();
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (!userId) return fail(err("signInRequired"), 401);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail(err("invalidRequest"), 400);
    }

    const result = await askHelp(userId, body, todayInBerlin());
    if (!result.ok) return fail(result.error, result.status);
    return NextResponse.json(result.data);
  } catch (error) {
    console.error("POST /api/help/ask failed:", error instanceof Error ? error.name : "unknown error");
    return fail(err("helpAskFailed"), 500);
  }
}
