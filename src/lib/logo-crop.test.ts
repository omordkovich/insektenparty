import { describe, expect, it } from "vitest";
import {
  clampCrop,
  cropOutputSize,
  cropSizeRange,
  initialCrop,
  MIN_CROP,
  panCrop,
  sizeToZoom,
  zoomCrop,
  zoomToSize,
} from "./logo-crop";

describe("initialCrop", () => {
  it("takes the largest centered square", () => {
    expect(initialCrop(4000, 500)).toEqual({ x: 1750, y: 0, size: 500 });
    expect(initialCrop(300, 600)).toEqual({ x: 0, y: 150, size: 300 });
  });
});

describe("clampCrop", () => {
  it("keeps the square inside the image", () => {
    expect(clampCrop({ x: -50, y: 900, size: 400 }, 1000, 1000)).toEqual({ x: 0, y: 600, size: 400 });
  });

  it("limits the size to the shorter image edge", () => {
    expect(clampCrop({ x: 0, y: 0, size: 2000 }, 1000, 1000)).toEqual({ x: 0, y: 0, size: 1000 });
  });

  it("never goes below MIN_CROP original pixels", () => {
    expect(MIN_CROP).toBe(64);
    expect(clampCrop({ x: 100, y: 100, size: 10 }, 1000, 1000)).toEqual({ x: 100, y: 100, size: 64 });
  });

  it("allows less than MIN_CROP only when the image itself is smaller", () => {
    expect(clampCrop({ x: 0, y: 0, size: 80 }, 80, 60).size).toBe(60);
    expect(clampCrop({ x: 0, y: 0, size: 10 }, 80, 60).size).toBe(60);
    expect(clampCrop({ x: 50, y: 5, size: 10 }, 80, 60)).toEqual({ x: 20, y: 0, size: 60 });
  });
});

describe("zoomCrop", () => {
  it("zooms around the middle", () => {
    expect(zoomCrop({ x: 0, y: 0, size: 1000 }, 2, 1000, 1000)).toEqual({ x: 250, y: 250, size: 500 });
  });

  it("zooming out stops at the image edge", () => {
    expect(zoomCrop({ x: 250, y: 250, size: 500 }, 0.1, 1000, 1000)).toEqual({ x: 0, y: 0, size: 1000 });
  });

  it("zooming in stops at MIN_CROP and stays centered", () => {
    expect(zoomCrop({ x: 400, y: 400, size: 200 }, 100, 1000, 1000)).toEqual({ x: 468, y: 468, size: 64 });
  });

  it("keeps the square inside the image after zooming out near an edge", () => {
    expect(zoomCrop({ x: 1500, y: 0, size: 500 }, 0.5, 2000, 1000)).toEqual({ x: 1000, y: 0, size: 1000 });
  });
});

describe("panCrop", () => {
  it("moves the picture with the pointer (the square the other way), in original pixels", () => {
    // The 500 px square is shown 250 px wide: 1 view pixel = 2 original pixels.
    expect(panCrop({ x: 250, y: 250, size: 500 }, 10, -20, 250, 1000, 1000)).toEqual({ x: 230, y: 290, size: 500 });
  });

  it("stops at the image edge", () => {
    expect(panCrop({ x: 10, y: 10, size: 500 }, 100, 100, 250, 1000, 1000)).toEqual({ x: 0, y: 0, size: 500 });
  });
});

describe("cropSizeRange", () => {
  it("runs from MIN_CROP to the shorter edge", () => {
    expect(cropSizeRange(4000, 3000)).toEqual({ min: 64, max: 3000 });
    expect(cropSizeRange(80, 60)).toEqual({ min: 60, max: 60 });
  });
});

describe("zoomToSize / sizeToZoom", () => {
  const range = { min: 64, max: 4096 };

  it("maps 0 to the whole image and 1 to the closest zoom", () => {
    expect(zoomToSize(0, range)).toBe(4096);
    expect(zoomToSize(1, range)).toBe(64);
    // Even steps in zoom, not in pixels: the middle is the geometric mean.
    expect(zoomToSize(0.5, range)).toBeCloseTo(512);
  });

  it("is the inverse of sizeToZoom", () => {
    expect(sizeToZoom(4096, range)).toBe(0);
    expect(sizeToZoom(64, range)).toBe(1);
    expect(sizeToZoom(zoomToSize(0.3, range), range)).toBeCloseTo(0.3);
  });

  it("has nothing to zoom when the image is no larger than the smallest crop", () => {
    expect(sizeToZoom(60, { min: 60, max: 60 })).toBe(0);
    expect(zoomToSize(0.7, { min: 60, max: 60 })).toBe(60);
  });
});

describe("cropOutputSize", () => {
  it("scales large crops down to 256", () => {
    expect(cropOutputSize({ x: 0, y: 0, size: 1000 })).toBe(256);
  });

  it("never scales small crops up", () => {
    expect(cropOutputSize({ x: 0, y: 0, size: 80 })).toBe(80);
    expect(cropOutputSize({ x: 0, y: 0, size: 100.4 })).toBe(100);
  });
});
