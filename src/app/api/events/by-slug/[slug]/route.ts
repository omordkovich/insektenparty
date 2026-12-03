import { NextResponse } from "next/server";
import { apiErrors, errorResponse } from "@/i18n/api-errors";
import { err, translateError } from "@/i18n/errors";
import { EVENT_EXPIRED_ERROR, EVENT_LOCKED_ERROR } from "@/services/event-access-service";
import { getEventView } from "@/services/event-view-service";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

// The event page as JSON, for the mobile app: it opens the same links as
// the website (gastzilla.de/event/<slug>) and asks here what to show. Who
// is asking comes from `Authorization: Bearer` (owner) and `x-event-access`
// (unlocked guest) - or the website's cookies, which work the same way.
//
//   200 { status: "ok", ... }        the event, owner-only fields null for guests
//   308 → /api/events/by-slug/<new>  renamed event (old links keep working)
//   403 { error, eventId, title }    password needed: POST /api/events/<eventId>/unlock
//   404 { error }                    no such event
//   410 { error }                    expired (only the owner still sees it)
export async function GET(request: Request, context: RouteContext) {
  const fail = apiErrors();
  try {
    const { slug } = await context.params;
    const view = await getEventView(slug);
    // Depends on who asks (owner fields, unlock) - never cache it anywhere.
    const headers = { "Cache-Control": "private, no-store" };

    switch (view.status) {
      case "notFound":
        return fail(err("eventNotFound"), 404);
      case "moved":
        return NextResponse.redirect(
          new URL(`/api/events/by-slug/${encodeURIComponent(view.slug)}`, request.url),
          308,
        );
      case "expired":
        return errorResponse(view.locale, EVENT_EXPIRED_ERROR, 410);
      case "locked":
        return NextResponse.json(
          { error: translateError(view.locale, EVENT_LOCKED_ERROR), eventId: view.eventId, title: view.title },
          { status: 403, headers },
        );
      case "ok":
        return NextResponse.json(view, { headers });
    }
  } catch (error) {
    console.error("GET /api/events/by-slug/[slug] failed:", error);
    return fail(err("eventOpenFailed"), 500);
  }
}
