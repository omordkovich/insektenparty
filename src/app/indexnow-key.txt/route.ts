import { isValidIndexNowKey } from "@/lib/search-engines";

// IndexNow key file: search engines (Bing, Yandex) fetch it to check that a
// URL submission (scripts/indexnow-submit.mts) really comes from this site.
// No valid INDEXNOW_KEY set: 404.
export function GET() {
  const key = process.env.INDEXNOW_KEY?.trim();
  if (!isValidIndexNowKey(key)) return new Response("Not found", { status: 404 });
  return new Response(key, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
