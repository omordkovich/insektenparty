import { beforeEach, describe, expect, it, vi } from "vitest";

const tokenGetClaims = vi.fn();
const cookieGetClaims = vi.fn();
const requestHeaders = new Map<string, string>();

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({ auth: { getClaims: tokenGetClaims } })),
}));
vi.mock("./server", () => ({
  createClient: vi.fn(async () => ({ auth: { getClaims: cookieGetClaims } })),
}));
vi.mock("next/headers", () => ({
  headers: vi.fn(async () => ({ get: (name: string) => requestHeaders.get(name.toLowerCase()) ?? null })),
}));

const { bearerToken, getRequestClaims, getRequestUserId } = await import("./request-auth");

beforeEach(() => {
  requestHeaders.clear();
  tokenGetClaims.mockReset();
  cookieGetClaims.mockReset();
});

describe("bearerToken", () => {
  it("reads the token of a Bearer header", () => {
    expect(bearerToken("Bearer abc.def.ghi")).toBe("abc.def.ghi");
    expect(bearerToken("bearer  abc ")).toBe("abc");
  });

  it("ignores everything else", () => {
    expect(bearerToken(null)).toBeNull();
    expect(bearerToken("")).toBeNull();
    expect(bearerToken("Basic abc")).toBeNull();
    expect(bearerToken("Bearer")).toBeNull();
    expect(bearerToken("Bearer a b")).toBeNull();
  });
});

describe("getRequestClaims", () => {
  it("uses the cookie session without a bearer header", async () => {
    cookieGetClaims.mockResolvedValue({ data: { claims: { sub: "web-user" } } });
    expect(await getRequestUserId()).toBe("web-user");
    expect(tokenGetClaims).not.toHaveBeenCalled();
  });

  it("verifies a bearer token (mobile app)", async () => {
    requestHeaders.set("authorization", "Bearer app-token");
    tokenGetClaims.mockResolvedValue({ data: { claims: { sub: "app-user" } }, error: null });
    expect(await getRequestUserId()).toBe("app-user");
    expect(tokenGetClaims).toHaveBeenCalledWith("app-token");
    expect(cookieGetClaims).not.toHaveBeenCalled();
  });

  it("treats an invalid token as signed out, without falling back to cookies", async () => {
    requestHeaders.set("authorization", "Bearer expired");
    tokenGetClaims.mockResolvedValue({ data: null, error: new Error("JWT expired") });
    cookieGetClaims.mockResolvedValue({ data: { claims: { sub: "web-user" } } });
    expect(await getRequestClaims()).toBeNull();
    expect(cookieGetClaims).not.toHaveBeenCalled();
  });

  it("returns null when nobody is signed in", async () => {
    cookieGetClaims.mockResolvedValue({ data: null });
    expect(await getRequestUserId()).toBeUndefined();
  });
});
