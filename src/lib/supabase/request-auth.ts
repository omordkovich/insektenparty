import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { createClient } from "./server";

// Who sent this request: the website signs in with Supabase's session
// cookies, the mobile app sends its access token as
// `Authorization: Bearer <jwt>` (a native app has no cookie jar we control).
// API routes ask here instead of reading the cookie session directly, so
// both work the same way.
//
// A bearer header that is present wins over cookies: an invalid or expired
// token means "not signed in" - it never falls back to a cookie session.
// Cross-site pages can't set this header, so it adds no CSRF risk.

type ServerClient = Awaited<ReturnType<typeof createClient>>;
export type RequestClaims = NonNullable<Awaited<ReturnType<ServerClient["auth"]["getClaims"]>>["data"]>["claims"];

// "Bearer <token>" → token; anything else → null.
export function bearerToken(authorization: string | null | undefined): string | null {
  const match = /^Bearer\s+(\S+)\s*$/i.exec(authorization ?? "");
  return match ? match[1] : null;
}

// A client without any session storage: it only verifies the given token.
function createTokenClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );
}

export async function getRequestClaims(): Promise<RequestClaims | null> {
  const token = bearerToken((await headers()).get("authorization"));
  if (token) {
    const { data, error } = await createTokenClient().auth.getClaims(token);
    return error ? null : (data?.claims ?? null);
  }
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims ?? null;
}

export async function getRequestUserId(): Promise<string | undefined> {
  return (await getRequestClaims())?.sub ?? undefined;
}
