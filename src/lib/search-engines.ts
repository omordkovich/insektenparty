import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site";

// Helpers that let search engines find the site faster: ownership
// verification for their webmaster tools, and IndexNow (Bing, Yandex and
// others; Google does not take part - use the Search Console there).
// Pure functions (tested); kept free of Next.js runtime APIs.

// process.env or any map with GOOGLE_SITE_VERIFICATION, BING_SITE_VERIFICATION, YANDEX_VERIFICATION.
type Env = Record<string, string | undefined>;

// <meta> verification tags for Google Search Console, Bing Webmaster Tools
// and Yandex Webmaster from their codes (Vercel environment variables, read
// at build time - set them, then redeploy). No code, no tag.
export function siteVerification(env: Env): Metadata["verification"] {
  const google = env.GOOGLE_SITE_VERIFICATION?.trim();
  const bing = env.BING_SITE_VERIFICATION?.trim();
  const yandex = env.YANDEX_VERIFICATION?.trim();
  if (!google && !bing && !yandex) return undefined;
  return {
    ...(google ? { google } : {}),
    ...(yandex ? { yandex } : {}),
    ...(bing ? { other: { "msvalidate.01": bing } } : {}),
  };
}

// IndexNow: the key is published at this path, the submission points there.
export const INDEXNOW_KEY_PATH = "/indexnow-key.txt";
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";

// IndexNow keys: 8 to 128 characters, letters, digits and dashes.
export function isValidIndexNowKey(key: string | undefined): key is string {
  return typeof key === "string" && /^[A-Za-z0-9-]{8,128}$/.test(key);
}

// Every <loc> of a sitemap (the page addresses, not the hreflang links).
export function sitemapUrls(xml: string): string[] {
  return [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((match) =>
    match[1].replaceAll("&amp;", "&").replaceAll("&lt;", "<").replaceAll("&gt;", ">"),
  );
}

// Body of the IndexNow POST: only addresses of this site (IndexNow rejects
// the whole request for a foreign host).
export function indexNowPayload(urls: string[], key: string) {
  const site = new URL(SITE_URL);
  return {
    host: site.host,
    key,
    keyLocation: `${site.origin}${INDEXNOW_KEY_PATH}`,
    urlList: urls.filter((url) => new URL(url).host === site.host),
  };
}
