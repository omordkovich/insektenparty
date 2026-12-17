import { bearerToken } from "@/lib/supabase/request-auth";
import { SITE_URL } from "@/lib/site";

// CSRF guard for cookie-authenticated requests that a plain cross-site form
// could send (multipart/form-data is a "simple" content type, so unlike JSON
// it needs no CORS preflight). True when the request must be refused.
//
// - A bearer token (mobile app) cannot be set by a foreign page: always passes.
// - `Sec-Fetch-Site: cross-site` is set by the browser and cannot be forged.
// - A present `Origin` must be this site: the request's own origin (works for
//   localhost and preview deployments), the forwarded host behind a proxy or
//   the public SITE_URL. "null" (opaque origin) is foreign.
// Requests with neither header (old browsers, curl) pass: the cookie session
// is still required, and CSRF needs a browser that sends one of them.
export function isCrossSiteCookieRequest(request: Request): boolean {
  if (bearerToken(request.headers.get("authorization"))) return false;
  if (request.headers.get("sec-fetch-site") === "cross-site") return true;

  const origin = request.headers.get("origin");
  if (origin === null) return false;

  const own = new Set<string>([new URL(SITE_URL).origin, new URL(request.url).origin]);
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost) {
    const proto = request.headers.get("x-forwarded-proto") ?? "https";
    own.add(`${proto}://${forwardedHost}`);
  }
  return !own.has(origin);
}
