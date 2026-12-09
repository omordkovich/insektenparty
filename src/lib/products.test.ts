import { describe, expect, it } from "vitest";
import { formatPrice, vatNoteKey } from "@/lib/products";

describe("formatPrice", () => {
  it("writes euros per language", () => {
    expect(formatPrice(299, "de")).toBe("2,99 €");
    expect(formatPrice(99, "en")).toBe("€0.99");
  });
});

describe("vatNoteKey", () => {
  it("names the included VAT, or no VAT for a small business", () => {
    expect(vatNoteKey(false)).toBe("vatIncluded");
    expect(vatNoteKey(true)).toBe("vatSmallBusiness");
  });

  it("follows LEGAL_INFO by default", async () => {
    const { LEGAL_INFO } = await import("@/lib/legal-info");
    expect(vatNoteKey()).toBe(LEGAL_INFO.smallBusiness ? "vatSmallBusiness" : "vatIncluded");
  });
});
