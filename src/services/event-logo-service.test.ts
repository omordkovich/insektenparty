import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { err } from "@/i18n/errors";
import { LOGO_MAX_UPLOAD_BYTES } from "@/lib/event-logo";

vi.mock("@/repositories/event-repository", () => ({
  getEventLogoInfo: vi.fn(),
  getAllLogoRefs: vi.fn(async () => []),
  setEventLogo: vi.fn(async () => true),
}));
vi.mock("@/services/event-lifecycle-service", () => ({
  EVENT_OVER_ERROR: { key: "eventOver" },
  denyIfOver: vi.fn(async () => null),
}));
vi.mock("@/lib/cloudinary-logo", () => ({
  isCloudinaryConfigured: vi.fn(() => true),
  uploadLogo: vi.fn(),
  destroyLogo: vi.fn(async () => undefined),
  listLogoPublicIds: vi.fn(async () => []),
}));
vi.mock("@/lib/payments", () => ({ paymentMode: vi.fn(() => "stripe") }));

const { uploadEventLogo, removeEventLogo, sweepOrphanLogos } = await import("@/services/event-logo-service");
const { getEventLogoInfo, setEventLogo, getAllLogoRefs } = await import("@/repositories/event-repository");
const { denyIfOver } = await import("@/services/event-lifecycle-service");
const { isCloudinaryConfigured, uploadLogo, destroyLogo, listLogoPublicIds } = await import("@/lib/cloudinary-logo");
const { paymentMode } = await import("@/lib/payments");

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const GIF = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 2, 3]);
const URL_V1 = "https://res.cloudinary.com/x/image/upload/v1/upload/o/e.webp";
const URL_V2 = "https://res.cloudinary.com/x/image/upload/v2/upload/o/e.webp";

function upload(file: Blob | null = new Blob([PNG], { type: "image/png" }), rightsConfirmed = true) {
  return uploadEventLogo("event-id", "owner-id", { file, rightsConfirmed });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getEventLogoInfo).mockResolvedValue({ plan: "paid", logoUrl: null });
  vi.mocked(denyIfOver).mockResolvedValue(null);
  vi.mocked(isCloudinaryConfigured).mockReturnValue(true);
  vi.mocked(paymentMode).mockReturnValue("stripe");
  vi.mocked(uploadLogo).mockResolvedValue(URL_V1);
  vi.mocked(setEventLogo).mockResolvedValue(true);
});
afterEach(() => vi.unstubAllEnvs());

describe("uploadEventLogo", () => {
  it("refuses a free event with 403 logoPaidOnly", async () => {
    vi.mocked(getEventLogoInfo).mockResolvedValue({ plan: "free", logoUrl: null });
    expect(await upload()).toEqual({ ok: false, status: 403, error: err("logoPaidOnly") });
    expect(uploadLogo).not.toHaveBeenCalled();
  });

  it("answers 404 for a foreign or missing event", async () => {
    vi.mocked(getEventLogoInfo).mockResolvedValue(undefined);
    expect(await upload()).toEqual({ ok: false, status: 404, error: err("eventNotFound") });
    expect(uploadLogo).not.toHaveBeenCalled();
  });

  it("answers like denyIfOver when the event is over", async () => {
    vi.mocked(denyIfOver).mockResolvedValue({ ok: false, status: 409, error: err("eventOver") });
    expect(await upload()).toEqual({ ok: false, status: 409, error: err("eventOver") });
    expect(uploadLogo).not.toHaveBeenCalled();
  });

  it("requires the rights confirmation", async () => {
    expect(await upload(undefined, false)).toEqual({ ok: false, status: 400, error: err("logoRightsRequired") });
    expect(uploadLogo).not.toHaveBeenCalled();
  });

  it("refuses a file over 2 MB", async () => {
    const big = new Blob([new Uint8Array(LOGO_MAX_UPLOAD_BYTES + 1)], { type: "image/png" });
    expect(await upload(big)).toEqual({ ok: false, status: 400, error: err("logoTooLarge") });
    expect(uploadLogo).not.toHaveBeenCalled();
  });

  it("decides by magic bytes, not by the declared type", async () => {
    expect(await upload(new Blob([GIF], { type: "image/png" }))).toEqual({
      ok: false,
      status: 400,
      error: err("logoInvalidType"),
    });
    expect(uploadLogo).not.toHaveBeenCalled();
  });

  it("refuses a missing file", async () => {
    expect(await upload(null)).toEqual({ ok: false, status: 400, error: err("logoInvalidType") });
  });

  it("refuses with 403 when uploads are not allowed (production, no Stripe)", async () => {
    vi.mocked(paymentMode).mockReturnValue("dummy");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(await upload()).toEqual({ ok: false, status: 403, error: err("logoUploadUnavailable") });
    expect(uploadLogo).not.toHaveBeenCalled();
  });

  it("answers 503 when Cloudinary is not configured", async () => {
    vi.mocked(isCloudinaryConfigured).mockReturnValue(false);
    expect(await upload()).toEqual({ ok: false, status: 503, error: err("logoUploadUnavailable") });
    expect(uploadLogo).not.toHaveBeenCalled();
  });

  it("uploads, stores the secure url with the confirmation time and returns it", async () => {
    expect(await upload()).toEqual({ ok: true, data: { logoUrl: URL_V1 } });
    expect(uploadLogo).toHaveBeenCalledWith(expect.any(Uint8Array), "png", "owner-id", "event-id");
    expect(setEventLogo).toHaveBeenCalledWith("event-id", "owner-id", URL_V1, expect.any(Date));
  });

  it("stores the new url on a second upload", async () => {
    vi.mocked(getEventLogoInfo).mockResolvedValue({ plan: "paid", logoUrl: URL_V1 });
    vi.mocked(uploadLogo).mockResolvedValue(URL_V2);
    expect(await upload()).toEqual({ ok: true, data: { logoUrl: URL_V2 } });
    expect(setEventLogo).toHaveBeenCalledWith("event-id", "owner-id", URL_V2, expect.any(Date));
  });
});

describe("removeEventLogo", () => {
  it("clears the columns and destroys the Cloudinary asset", async () => {
    vi.mocked(getEventLogoInfo).mockResolvedValue({ plan: "paid", logoUrl: URL_V1 });
    expect(await removeEventLogo("event-id", "owner-id")).toEqual({ ok: true, data: { ok: true } });
    expect(setEventLogo).toHaveBeenCalledWith("event-id", "owner-id", null, null);
    expect(destroyLogo).toHaveBeenCalledWith("owner-id", "event-id");
  });

  it("works on a free event too", async () => {
    vi.mocked(getEventLogoInfo).mockResolvedValue({ plan: "free", logoUrl: URL_V1 });
    expect((await removeEventLogo("event-id", "owner-id")).ok).toBe(true);
    expect(destroyLogo).toHaveBeenCalledOnce();
  });

  it("is ok without a stored logo and does not call Cloudinary", async () => {
    expect(await removeEventLogo("event-id", "owner-id")).toEqual({ ok: true, data: { ok: true } });
    expect(destroyLogo).not.toHaveBeenCalled();
  });

  it("answers 404 for a foreign or missing event", async () => {
    vi.mocked(getEventLogoInfo).mockResolvedValue(undefined);
    expect(await removeEventLogo("event-id", "owner-id")).toEqual({
      ok: false,
      status: 404,
      error: err("eventNotFound"),
    });
    expect(destroyLogo).not.toHaveBeenCalled();
  });
});

describe("sweepOrphanLogos", () => {
  const A = "11111111-1111-4111-8111-111111111111";
  const E1 = "aaaaaaaa-0000-4000-8000-000000000001";
  const E2 = "aaaaaaaa-0000-4000-8000-000000000002";
  const E3 = "aaaaaaaa-0000-4000-8000-000000000003";
  const LIVE = "https://res.cloudinary.com/x/image/upload/v3/upload/11111111-1111-4111-8111-111111111111/aaaaaaaa-0000-4000-8000-000000000001.webp";

  const OLD = "2026-12-01T10:00:00Z";

  it("destroys images without event or without a stored logo, keeps the rest", async () => {
    vi.mocked(listLogoPublicIds).mockResolvedValue([
      { publicId: `upload/${A}/${E1}`, createdAt: OLD },
      { publicId: `upload/${A}/${E2}`, createdAt: OLD },
      { publicId: `upload/${A}/${E3}`, createdAt: OLD },
      { publicId: "something-else", createdAt: OLD },
    ]);
    vi.mocked(getAllLogoRefs).mockResolvedValue([
      { id: E1, ownerId: A, logoUrl: LIVE },
      { id: E3, ownerId: A, logoUrl: null },
    ]);
    expect(await sweepOrphanLogos()).toBe(2);
    expect(destroyLogo).toHaveBeenCalledTimes(2);
    expect(destroyLogo).toHaveBeenCalledWith(A, E2);
    expect(destroyLogo).toHaveBeenCalledWith(A, E3);
  });

  it("keeps an unreferenced image that is younger than one hour (upload in flight)", async () => {
    vi.mocked(listLogoPublicIds).mockResolvedValue([
      { publicId: `upload/${A}/${E2}`, createdAt: new Date(Date.now() - 10 * 60 * 1000).toISOString() },
      { publicId: `upload/${A}/${E3}`, createdAt: new Date(Date.now() - 61 * 60 * 1000).toISOString() },
    ]);
    vi.mocked(getAllLogoRefs).mockResolvedValue([]);
    expect(await sweepOrphanLogos()).toBe(1);
    expect(destroyLogo).toHaveBeenCalledTimes(1);
    expect(destroyLogo).toHaveBeenCalledWith(A, E3);
  });

  it("lists Cloudinary first and only then reads the database references", async () => {
    const order: string[] = [];
    vi.mocked(listLogoPublicIds).mockImplementation(async () => {
      order.push("list");
      return [];
    });
    vi.mocked(getAllLogoRefs).mockImplementation(async () => {
      order.push("refs");
      return [];
    });
    await sweepOrphanLogos();
    expect(order).toEqual(["list", "refs"]);
  });

  it("does nothing when there are no images", async () => {
    vi.mocked(listLogoPublicIds).mockResolvedValue([]);
    vi.mocked(getAllLogoRefs).mockResolvedValue([]);
    expect(await sweepOrphanLogos()).toBe(0);
    expect(destroyLogo).not.toHaveBeenCalled();
  });
});
