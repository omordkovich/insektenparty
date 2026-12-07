import { describe, expect, it } from "vitest";
import {
  BANNER_MIN_CARDS,
  STRIP_SPEED_PX_PER_S,
  centerOn,
  bannerLoops,
  nearestCard,
  bannerReviews,
  stripAdvance,
} from "@/lib/reviews-banner";

const fallbackNames = { de: "Gastgeber:in", en: "Host", ru: "Организатор" } as const;
const fallbackName = (language: keyof typeof fallbackNames) => fallbackNames[language];

describe("bannerReviews", () => {
  it("has no cards while there is no approved review - no examples", () => {
    expect(bannerReviews([], fallbackName)).toEqual([]);
  });

  it("shows the approved reviews", () => {
    expect(bannerReviews([{ rating: 4, text: "Prima", displayName: "Mia", language: "de" }], fallbackName)).toEqual([
      { rating: 4, text: "Prima", name: "Mia", language: "de" },
    ]);
  });

  it("keeps every review in the language it was written in", () => {
    const items = bannerReviews(
      [
        { rating: 5, text: "Great tool", displayName: "Sam", language: "en" },
        { rating: 5, text: "Отлично", displayName: "Оля", language: "ru" },
      ],
      fallbackName,
    );
    expect(items.map((item) => [item.text, item.language])).toEqual([
      ["Great tool", "en"],
      ["Отлично", "ru"],
    ]);
  });

  it("names a review without first name in its own language, whatever the page language", () => {
    const items = bannerReviews(
      [
        { rating: 5, text: "Great tool", displayName: null, language: "en" },
        { rating: 5, text: "Отлично", displayName: null, language: "ru" },
      ],
      fallbackName,
    );
    expect(items.map((item) => item.name)).toEqual(["Host", "Организатор"]);
  });
});

describe("bannerLoops", () => {
  it("runs as an endless strip only from six reviews on", () => {
    expect(bannerLoops(6)).toBe(true);
    expect(bannerLoops(20)).toBe(true);
  });
  it("shows fewer reviews each exactly once, standing still", () => {
    expect(bannerLoops(5)).toBe(false);
    expect(bannerLoops(1)).toBe(false);
    expect(bannerLoops(0)).toBe(false);
  });
  it("needs at least six cards for the endless strip", () => {
    expect(BANNER_MIN_CARDS).toBe(6);
  });
});

describe("stripAdvance", () => {
  it("moves at a constant speed", () => {
    expect(stripAdvance(100, 0.5, 20, 1000)).toBe(110);
  });
  it("wraps by one copy so the endless strip has no seam", () => {
    expect(stripAdvance(995, 0.5, 20, 1000)).toBe(5);
  });
  it("stays put without a measured copy", () => {
    expect(stripAdvance(100, 0.5, 20, 0)).toBe(100);
  });
  it("is slow enough to read: about 25 px per second", () => {
    expect(STRIP_SPEED_PX_PER_S).toBe(25);
  });
});

describe("nearestCard", () => {
  it("finds the card whose middle is closest", () => {
    expect(nearestCard([100, 400, 700], 380)).toBe(1);
    expect(nearestCard([100, 400, 700], 0)).toBe(0);
    expect(nearestCard([100, 400, 700], 9999)).toBe(2);
  });
});

describe("centerOn", () => {
  it("returns the scroll position that puts the card in the middle", () => {
    // card 600-888 (middle 744) in a 766 px wide strip
    expect(centerOn(600, 288, 766)).toBe(361);
  });
});
