import { describe, expect, it } from "vitest";
import { LOGO_PATH } from "./logo";
import { SPINNER_G, SPINNER_SPIKES } from "./logo-spinner";

describe("logo-spinner", () => {
  it("cuts the G and four distinct spikes out of the logo path", () => {
    const parts = [SPINNER_G, ...SPINNER_SPIKES];
    expect(new Set(parts).size).toBe(5);
    for (const part of parts) {
      expect(part.startsWith("M ")).toBe(true);
      expect(LOGO_PATH).toContain(part);
    }
  });
});
