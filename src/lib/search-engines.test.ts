import { describe, expect, it } from "vitest";
import {
  INDEXNOW_ENDPOINT,
  INDEXNOW_KEY_PATH,
  indexNowPayload,
  isValidIndexNowKey,
  siteVerification,
  sitemapUrls,
} from "@/lib/search-engines";

describe("siteVerification", () => {
  it("puts the Google, Bing and Yandex codes into meta tags", () => {
    expect(
      siteVerification({ GOOGLE_SITE_VERIFICATION: "g1", BING_SITE_VERIFICATION: "b1", YANDEX_VERIFICATION: "y1" }),
    ).toEqual({ google: "g1", yandex: "y1", other: { "msvalidate.01": "b1" } });
  });

  it("sets only the codes that are there", () => {
    expect(siteVerification({ GOOGLE_SITE_VERIFICATION: " g1 " })).toEqual({ google: "g1" });
  });

  it("adds no tags without codes", () => {
    expect(siteVerification({})).toBeUndefined();
    expect(siteVerification({ GOOGLE_SITE_VERIFICATION: "  " })).toBeUndefined();
  });
});

describe("isValidIndexNowKey", () => {
  it("accepts 8 to 128 letters, digits and dashes", () => {
    expect(isValidIndexNowKey("a1b2c3d4")).toBe(true);
    expect(isValidIndexNowKey("abc-DEF-123-456")).toBe(true);
    expect(isValidIndexNowKey("x".repeat(128))).toBe(true);
  });

  it("rejects short, long or odd keys", () => {
    expect(isValidIndexNowKey(undefined)).toBe(false);
    expect(isValidIndexNowKey("short")).toBe(false);
    expect(isValidIndexNowKey("x".repeat(129))).toBe(false);
    expect(isValidIndexNowKey("has space1")).toBe(false);
    expect(isValidIndexNowKey("slash/12345")).toBe(false);
  });
});

describe("sitemapUrls", () => {
  it("reads every page address of the sitemap, not the language links", () => {
    const xml = `<?xml version="1.0"?><urlset><url><loc>https://gastzilla.de/</loc>
      <xhtml:link rel="alternate" hreflang="en" href="https://gastzilla.de/en" /></url>
      <url><loc>https://gastzilla.de/einladung?a=1&amp;b=2</loc></url></urlset>`;
    expect(sitemapUrls(xml)).toEqual(["https://gastzilla.de/", "https://gastzilla.de/einladung?a=1&b=2"]);
  });
});

describe("indexNowPayload", () => {
  it("submits the site's own addresses with the key file on the site", () => {
    expect(INDEXNOW_KEY_PATH).toBe("/indexnow-key.txt");
    expect(INDEXNOW_ENDPOINT).toBe("https://api.indexnow.org/indexnow");
    expect(
      indexNowPayload(["https://gastzilla.de/", "https://gastzilla.de/en", "https://other.example/x"], "a1b2c3d4"),
    ).toEqual({
      host: "gastzilla.de",
      key: "a1b2c3d4",
      keyLocation: "https://gastzilla.de/indexnow-key.txt",
      urlList: ["https://gastzilla.de/", "https://gastzilla.de/en"],
    });
  });
});
