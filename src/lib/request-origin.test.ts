import { describe, expect, it } from "vitest";
import { isCrossSiteCookieRequest } from "@/lib/request-origin";

function req(headers: Record<string, string>, url = "http://localhost:3000/api/events/x/logo") {
  return new Request(url, { method: "POST", headers });
}

describe("isCrossSiteCookieRequest", () => {
  it("lets a same-origin browser request pass (localhost dev)", () => {
    expect(isCrossSiteCookieRequest(req({ origin: "http://localhost:3000", "sec-fetch-site": "same-origin" }))).toBe(false);
  });

  it("lets a request without Origin and Sec-Fetch-Site pass (older clients, curl)", () => {
    expect(isCrossSiteCookieRequest(req({}))).toBe(false);
  });

  it("blocks Sec-Fetch-Site: cross-site", () => {
    expect(isCrossSiteCookieRequest(req({ "sec-fetch-site": "cross-site" }))).toBe(true);
  });

  it("blocks a foreign Origin, also an opaque null Origin", () => {
    expect(isCrossSiteCookieRequest(req({ origin: "https://evil.example" }))).toBe(true);
    expect(isCrossSiteCookieRequest(req({ origin: "null" }))).toBe(true);
  });

  it("accepts the own site origin and the forwarded host behind a proxy", () => {
    expect(isCrossSiteCookieRequest(req({ origin: "https://gastzilla.de" }, "http://internal:3000/x"))).toBe(false);
    expect(
      isCrossSiteCookieRequest(
        req({ origin: "https://preview.example.app", "x-forwarded-host": "preview.example.app" }, "http://internal:3000/x"),
      ),
    ).toBe(false);
  });

  it("lets a bearer token request pass whatever the headers say (mobile app)", () => {
    expect(
      isCrossSiteCookieRequest(req({ authorization: "Bearer abc.def", origin: "https://evil.example", "sec-fetch-site": "cross-site" })),
    ).toBe(false);
  });

  it("does not trust a non-bearer Authorization header", () => {
    expect(isCrossSiteCookieRequest(req({ authorization: "Basic abc", "sec-fetch-site": "cross-site" }))).toBe(true);
  });
});
