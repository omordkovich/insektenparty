import { describe, expect, it } from "vitest";
import { ownerToolbarButtons } from "@/lib/owner-toolbar";

const URL = "https://res.cloudinary.com/x/image/upload/v1/upload/o/e.webp";

describe("ownerToolbarButtons", () => {
  it("shows all buttons on a running event; the logo button only when uploading is open or a logo exists", () => {
    expect(ownerToolbarButtons({ logoUrl: null, logoUploadAllowed: true, readOnly: false })).toEqual([
      "logo",
      "designs",
      "style",
      "settings",
    ]);
    expect(ownerToolbarButtons({ logoUrl: null, logoUploadAllowed: false, readOnly: false })).toEqual([
      "designs",
      "style",
      "settings",
    ]);
    expect(ownerToolbarButtons({ logoUrl: URL, logoUploadAllowed: false, readOnly: false })[0]).toBe("logo");
  });

  it("keeps only the delete-logo button on a finished event that has a logo", () => {
    expect(ownerToolbarButtons({ logoUrl: URL, logoUploadAllowed: true, readOnly: true })).toEqual(["logo"]);
  });

  it("shows nothing on a finished event without a logo (no upload when over)", () => {
    expect(ownerToolbarButtons({ logoUrl: null, logoUploadAllowed: true, readOnly: true })).toEqual([]);
  });
});
