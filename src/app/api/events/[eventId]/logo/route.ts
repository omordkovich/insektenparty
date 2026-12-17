import { apiErrors } from "@/i18n/api-errors";
import { err } from "@/i18n/errors";
import { NextResponse } from "next/server";
import { isCrossSiteCookieRequest } from "@/lib/request-origin";
import { getRequestClaims } from "@/lib/supabase/request-auth";
import { isUuid } from "@/lib/validation";
import { removeEventLogo, uploadEventLogo } from "@/services/event-logo-service";

type RouteContext = {
  params: Promise<{ eventId: string }>;
};

// multipart/form-data: "file" (the cropped JPG/PNG) and "rightsConfirmed"
// ("true" when the host ticked the rights box). Paid events only.
export async function POST(request: Request, context: RouteContext) {
  const fail = apiErrors(context);
  try {
    const { eventId } = await context.params;
    if (!isUuid(eventId)) {
      return fail(err("invalidEventId"), 400);
    }

    // The only cookie-authenticated multipart POST: a foreign page could
    // submit it as a plain form, so refuse cross-site requests (bearer
    // requests of the mobile app pass).
    if (isCrossSiteCookieRequest(request)) {
      return fail(err("invalidRequest"), 403);
    }

    const claims = await getRequestClaims();
    const userId = claims?.sub;
    if (!userId) {
      return fail(err("signInRequired"), 401);
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return fail(err("invalidRequest"), 400);
    }
    const file = form.get("file");

    const result = await uploadEventLogo(eventId, userId, {
      file: file instanceof Blob ? file : null,
      rightsConfirmed: form.get("rightsConfirmed") === "true",
    });
    if (!result.ok) {
      return fail(result.error, result.status);
    }

    return NextResponse.json(result.data);
  } catch (error) {
    console.error("POST /api/events/[eventId]/logo failed:", error);
    return fail(err("logoUploadFailed"), 500);
  }
}

// Removes the own logo for good (database and Cloudinary).
export async function DELETE(_request: Request, context: RouteContext) {
  const fail = apiErrors(context);
  try {
    const { eventId } = await context.params;
    if (!isUuid(eventId)) {
      return fail(err("invalidEventId"), 400);
    }

    const claims = await getRequestClaims();
    const userId = claims?.sub;
    if (!userId) {
      return fail(err("signInRequired"), 401);
    }

    const result = await removeEventLogo(eventId, userId);
    if (!result.ok) {
      return fail(result.error, result.status);
    }

    return NextResponse.json(result.data);
  } catch (error) {
    console.error("DELETE /api/events/[eventId]/logo failed:", error);
    return fail(err("logoUploadFailed"), 500);
  }
}
