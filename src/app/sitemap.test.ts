import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { MetadataRoute } from "next";
import sitemap from "@/app/sitemap";
import { comparisonFor } from "@/lib/comparison";
import { ABOUT_UPDATED, HELP_UPDATED } from "@/lib/site";
import { PRIVACY_VERSION, WITHDRAWAL_VERSION } from "@/lib/legal-info";
import { designsFor, latestDesignUpdate } from "@/lib/designs";
import { latestOccasionUpdate, occasionsFor } from "@/lib/occasions";

const getLatestApproval = vi.fn<() => Promise<Date | null>>();
vi.mock("@/repositories/review-repository", () => ({ getLatestApproval: () => getLatestApproval() }));

describe("sitemap", () => {
  let entries: MetadataRoute.Sitemap = [];
  let byUrl = new Map<string, MetadataRoute.Sitemap[number]>();

  beforeAll(async () => {
    getLatestApproval.mockResolvedValue(null);
    entries = await sitemap();
    byUrl = new Map(entries.map((entry) => [entry.url, entry]));
  });

  it("lists the design overview and every design page in every language", () => {
    expect(byUrl.get("https://gastzilla.de/designs")?.lastModified).toBe(latestDesignUpdate("de"));
    expect(byUrl.get("https://gastzilla.de/ru/dizajny")?.lastModified).toBe(latestDesignUpdate("ru"));
    for (const design of designsFor("en")) {
      expect(byUrl.get(`https://gastzilla.de/en/designs/${design.slug}`)?.lastModified).toBe(design.updated);
    }
    expect(byUrl.get("https://gastzilla.de/designs/halloween-friedhof")?.alternates?.languages).toMatchObject({
      de: "https://gastzilla.de/designs/halloween-friedhof",
      en: "https://gastzilla.de/en/designs/halloween-graveyard",
      ru: "https://gastzilla.de/ru/dizajny/khellouin-kladbishche",
    });
  });

  it("lists the occasion overview with the newest occasion date", () => {
    expect(byUrl.get("https://gastzilla.de/einladung")?.lastModified).toBe(latestOccasionUpdate("de"));
    expect(byUrl.get("https://gastzilla.de/en/invitations")?.lastModified).toBe(latestOccasionUpdate("en"));
  });

  it("lists every occasion page with its own date", () => {
    for (const occasion of occasionsFor("de")) {
      const entry = byUrl.get(`https://gastzilla.de/einladung/${occasion.slug}`);
      expect(entry?.lastModified).toBe(occasion.updated);
    }
    for (const occasion of occasionsFor("en")) {
      const entry = byUrl.get(`https://gastzilla.de/en/invitations/${occasion.slug}`);
      expect(entry?.lastModified).toBe(occasion.updated);
    }
  });

  it("links each occasion page with its other language", () => {
    const languages = {
      de: "https://gastzilla.de/einladung/hochzeit",
      en: "https://gastzilla.de/en/invitations/wedding",
      ru: "https://gastzilla.de/ru/priglasheniya/svadba",
      "x-default": "https://gastzilla.de/einladung/hochzeit",
    };
    expect(byUrl.get("https://gastzilla.de/einladung/hochzeit")?.alternates?.languages).toEqual(languages);
    expect(byUrl.get("https://gastzilla.de/en/invitations/wedding")?.alternates?.languages).toEqual(languages);
    expect(byUrl.get("https://gastzilla.de/ru/priglasheniya/svadba")?.alternates?.languages).toEqual(languages);
  });

  it("lists the help page in every language, linked", () => {
    const languages = { de: "https://gastzilla.de/hilfe", en: "https://gastzilla.de/en/hilfe", ru: "https://gastzilla.de/ru/hilfe" };
    for (const url of Object.values(languages)) {
      expect(byUrl.get(url)?.lastModified).toBe(HELP_UPDATED);
      expect(byUrl.get(url)?.alternates?.languages).toMatchObject(languages);
    }
  });

  it("lists the About page in every language, linked", () => {
    const languages = {
      de: "https://gastzilla.de/about",
      en: "https://gastzilla.de/en/about",
      ru: "https://gastzilla.de/ru/about",
      "x-default": "https://gastzilla.de/about",
    };
    for (const url of [languages.de, languages.en, languages.ru]) {
      expect(byUrl.get(url)?.lastModified).toBe(ABOUT_UPDATED);
      expect(byUrl.get(url)?.alternates?.languages).toEqual(languages);
    }
  });

  it("lists the comparison page in every language with its date, linked", () => {
    const languages = {
      de: "https://gastzilla.de/vergleich",
      en: "https://gastzilla.de/en/vergleich",
      ru: "https://gastzilla.de/ru/vergleich",
      "x-default": "https://gastzilla.de/vergleich",
    };
    for (const locale of ["de", "en", "ru"] as const) {
      const entry = byUrl.get(languages[locale]);
      expect(entry?.lastModified).toBe(comparisonFor(locale).updated);
      expect(entry?.alternates?.languages).toEqual(languages);
    }
  });

  it("lists the English start page, linked with the German one", () => {
    const en = byUrl.get("https://gastzilla.de/en");
    expect(en?.alternates?.languages).toMatchObject({ de: "https://gastzilla.de/", en: "https://gastzilla.de/en" });
    expect(byUrl.get("https://gastzilla.de/")?.alternates?.languages).toMatchObject({ en: "https://gastzilla.de/en" });
  });

  it("lists every legal text in every language, linked with each other", () => {
    for (const path of ["/impressum", "/datenschutz", "/agb", "/widerruf"]) {
      const languages = {
        de: `https://gastzilla.de${path}`,
        en: `https://gastzilla.de/en${path}`,
        ru: `https://gastzilla.de/ru${path}`,
        "x-default": `https://gastzilla.de${path}`,
      };
      expect(byUrl.get(`https://gastzilla.de${path}`)?.alternates?.languages).toEqual(languages);
      expect(byUrl.get(`https://gastzilla.de/en${path}`)?.alternates?.languages).toEqual(languages);
      expect(byUrl.get(`https://gastzilla.de/ru${path}`)?.alternates?.languages).toEqual(languages);
    }
    expect(byUrl.get("https://gastzilla.de/en/datenschutz")?.lastModified).toBe(PRIVACY_VERSION);
    expect(byUrl.get("https://gastzilla.de/en/widerruf")?.lastModified).toBe(WITHDRAWAL_VERSION);
  });

  it("lists only translated pages under /en", () => {
    const english = entries.filter((entry) => entry.url.startsWith("https://gastzilla.de/en/"));
    const translated = ["/en/invitations", "/en/designs", "/en/hilfe", "/en/about", "/en/vergleich", "/en/impressum", "/en/datenschutz", "/en/agb", "/en/widerruf"];
    expect(english.every((entry) => translated.some((path) => entry.url.startsWith(`https://gastzilla.de${path}`)))).toBe(true);
  });

  it("never lists event pages", () => {
    expect(entries.some((entry) => entry.url.includes("/event/"))).toBe(false);
  });
});

describe("sitemap: reviews page", () => {
  beforeEach(() => {
    getLatestApproval.mockReset();
    vi.restoreAllMocks();
  });

  it("leaves the reviews page out while there is no approved review", async () => {
    getLatestApproval.mockResolvedValue(null);
    expect((await sitemap()).some((entry) => entry.url.includes("/bewertungen"))).toBe(false);
  });

  it("lists it in every language once a review is approved, dated by the newest", async () => {
    getLatestApproval.mockResolvedValue(new Date("2026-11-21T08:00:00Z"));
    const byUrl = new Map((await sitemap()).map((entry) => [entry.url, entry]));
    for (const url of ["https://gastzilla.de/bewertungen", "https://gastzilla.de/en/bewertungen", "https://gastzilla.de/ru/bewertungen"]) {
      expect(byUrl.get(url)?.lastModified).toBe("2026-11-21");
      expect(byUrl.get(url)?.alternates?.languages).toMatchObject({ "x-default": "https://gastzilla.de/bewertungen" });
    }
  });

  it("still builds when the database is unreachable", async () => {
    getLatestApproval.mockImplementation(async () => {
      throw new Error("down");
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await sitemap()).length).toBeGreaterThan(0);
  });
});
