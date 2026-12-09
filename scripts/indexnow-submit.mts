// Reports every address of the live sitemap to IndexNow (Bing, Yandex and
// other participating search engines; not Google - use the Search Console).
// Run after a deploy that added or changed pages:
//
//   npx tsx scripts/indexnow-submit.mts
//
// Needs INDEXNOW_KEY (same value as in Vercel) in the environment or in
// .env.local, and that key already live at https://gastzilla.de/indexnow-key.txt.
import { existsSync, readFileSync } from "node:fs";
import {
  INDEXNOW_ENDPOINT,
  INDEXNOW_KEY_PATH,
  indexNowPayload,
  isValidIndexNowKey,
  sitemapUrls,
} from "@/lib/search-engines";
import { SITE_URL } from "@/lib/site";

function keyFromEnv(): string | undefined {
  if (process.env.INDEXNOW_KEY) return process.env.INDEXNOW_KEY.trim();
  if (!existsSync(".env.local")) return undefined;
  return /^INDEXNOW_KEY=(.+)$/m.exec(readFileSync(".env.local", "utf8"))?.[1]?.trim();
}

const key = keyFromEnv();
if (!isValidIndexNowKey(key)) {
  console.error("INDEXNOW_KEY fehlt oder ist ungültig (8-128 Zeichen: Buchstaben, Ziffern, -).");
  process.exit(1);
}

const live = await fetch(`${SITE_URL}${INDEXNOW_KEY_PATH}`);
if (!live.ok || (await live.text()).trim() !== key) {
  console.error(`${SITE_URL}${INDEXNOW_KEY_PATH} liefert den Schlüssel nicht - erst INDEXNOW_KEY in Vercel setzen und deployen.`);
  process.exit(1);
}

const sitemap = await fetch(`${SITE_URL}/sitemap.xml`);
if (!sitemap.ok) {
  console.error(`Sitemap nicht erreichbar (HTTP ${sitemap.status}).`);
  process.exit(1);
}
const payload = indexNowPayload(sitemapUrls(await sitemap.text()), key);

const response = await fetch(INDEXNOW_ENDPOINT, {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify(payload),
});
// 200: accepted, 202: accepted, key check pending.
console.log(`IndexNow: ${payload.urlList.length} Adressen gemeldet - HTTP ${response.status} ${response.statusText}`);
if (!response.ok) {
  console.error(await response.text());
  process.exit(1);
}
