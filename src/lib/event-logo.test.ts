import { describe, expect, it } from "vitest";
import {
  detectLogoImageType,
  displayedLogoUrl,
  isLogoUploadAllowed,
  logoFolderPrefix,
  logoPublicId,
  parseLogoPublicId,
} from "./event-logo";

const U1 = "189a83d5-1111-4222-8333-444455556666";
const E1 = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

describe("detectLogoImageType", () => {
  it("erkennt PNG und JPEG an den Magic Bytes", () => {
    expect(
      detectLogoImageType(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]),
      ),
    ).toBe("png");
    expect(
      detectLogoImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10])),
    ).toBe("jpeg");
  });

  it("lehnt andere Formate ab", () => {
    const bytes = (s: string) => new TextEncoder().encode(s);
    expect(detectLogoImageType(bytes("GIF89a"))).toBeNull();
    expect(detectLogoImageType(bytes("<svg xmlns"))).toBeNull();
    expect(detectLogoImageType(bytes("RIFF\0\0\0\0WEBP"))).toBeNull();
    expect(detectLogoImageType(bytes("\0\0\0\x18ftypheic"))).toBeNull();
    expect(detectLogoImageType(new Uint8Array())).toBeNull();
  });
});

describe("public id", () => {
  it("baut public id und Ordner", () => {
    expect(logoPublicId("u1", "e1")).toBe("upload/u1/e1");
    expect(logoFolderPrefix("u1")).toBe("upload/u1/");
  });

  it("parst nur upload/<uuid>/<uuid>", () => {
    expect(parseLogoPublicId(`upload/${U1}/${E1}`)).toEqual({
      userId: U1,
      eventId: E1,
    });
    expect(parseLogoPublicId("upload/x/y")).toBeNull();
    expect(parseLogoPublicId(`themes/${U1}/${E1}`)).toBeNull();
    expect(parseLogoPublicId(`upload/${U1}`)).toBeNull();
  });
});

describe("isLogoUploadAllowed", () => {
  it("erlaubt Upload mit Stripe oder außerhalb von Produktion", () => {
    expect(isLogoUploadAllowed("stripe", "production")).toBe(true);
    expect(isLogoUploadAllowed("dummy", "production")).toBe(false);
    expect(isLogoUploadAllowed("off", "production")).toBe(false);
    expect(isLogoUploadAllowed("dummy", "preview")).toBe(true);
    expect(isLogoUploadAllowed("dummy", undefined)).toBe(true);
  });
});

describe("displayedLogoUrl", () => {
  it("shows the stored logo only on a paid event", () => {
    expect(displayedLogoUrl({ plan: "paid", logoUrl: "https://x.test/l.webp" })).toBe("https://x.test/l.webp");
    expect(displayedLogoUrl({ plan: "free", logoUrl: "https://x.test/l.webp" })).toBeNull();
  });

  it("is null without a stored logo", () => {
    expect(displayedLogoUrl({ plan: "paid", logoUrl: null })).toBeNull();
  });
});
