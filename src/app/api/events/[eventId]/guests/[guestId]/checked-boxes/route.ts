import { apiErrors } from "@/i18n/api-errors";
import { err } from "@/i18n/errors";
import { NextResponse } from "next/server";
import { getRequestClaims } from "@/lib/supabase/request-auth";
import { isUuid } from "@/lib/validation";
import { denyLockedEvent } from "@/services/event-access-service";
import { updateGuestCheckedBoxesForEvent } from "@/services/guest-service";

type RouteContext = {
  params: Promise<{ eventId: string; guestId: string }>;
};

// The owner ticks a guest's checkboxes straight in the info dialog
// (body: { checkedBoxes: string[] }). Guests use the edit form (PATCH ../).
export async function PATCH(request: Request, context: RouteContext) {
  const fail = apiErrors(context);
  try {
    const { eventId, guestId } = await context.params;
    if (!isUuid(eventId) || !isUuid(guestId)) {
      return fail(err("invalidId"), 400);
    }

    const denied = await denyLockedEvent(eventId);
    if (denied) return denied;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail(err("invalidRequest"), 400);
    }

    const claims = await getRequestClaims();
    const result = await updateGuestCheckedBoxesForEvent(eventId, guestId, body, claims?.sub);

    if (!result.ok) {
      return fail(result.error, result.status);
    }

    return NextResponse.json(result.data);
  } catch (error) {
    console.error("PATCH /api/events/[eventId]/guests/[guestId]/checked-boxes failed:", error);
    return fail(err("guestSaveFailed"), 500);
  }
}
