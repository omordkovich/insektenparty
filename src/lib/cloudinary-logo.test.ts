import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  config: vi.fn(),
  upload: vi.fn(),
  destroy: vi.fn(),
  deleteByPrefix: vi.fn(),
  resources: vi.fn(),
}));

vi.mock("cloudinary", () => ({
  v2: {
    config: mocks.config,
    uploader: { upload: mocks.upload, destroy: mocks.destroy },
    api: {
      delete_resources_by_prefix: mocks.deleteByPrefix,
      resources: mocks.resources,
    },
  },
}));

import {
  destroyLogo,
  destroyUserLogos,
  isCloudinaryConfigured,
  listLogoPublicIds,
  uploadLogo,
} from "@/lib/cloudinary-logo";

const options = {
  public_id: "upload/u/e",
  overwrite: true,
  invalidate: true,
  resource_type: "image",
  format: "webp",
  transformation: [
    { crop: "limit", width: 256, height: 256, quality: "auto:eco" },
  ],
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("isCloudinaryConfigured", () => {
  it("follows CLOUDINARY_URL", () => {
    vi.stubEnv("CLOUDINARY_URL", "cloudinary://k:s@c");
    expect(isCloudinaryConfigured()).toBe(true);
    vi.stubEnv("CLOUDINARY_URL", "");
    expect(isCloudinaryConfigured()).toBe(false);
    vi.unstubAllEnvs();
  });
});

describe("uploadLogo", () => {
  it("uploads a png data URI and returns secure_url", async () => {
    mocks.upload.mockResolvedValue({ secure_url: "https://x/v1/upload/u/e.webp" });
    const url = await uploadLogo(new Uint8Array([1, 2, 3]), "png", "u", "e");
    expect(mocks.upload).toHaveBeenCalledWith(
      "data:image/png;base64,AQID",
      options,
    );
    expect(url).toBe("https://x/v1/upload/u/e.webp");
  });

  it("uses the jpeg mime type", async () => {
    mocks.upload.mockResolvedValue({ secure_url: "u" });
    await uploadLogo(new Uint8Array([1, 2, 3]), "jpeg", "u", "e");
    expect(mocks.upload.mock.calls[0][0]).toBe("data:image/jpeg;base64,AQID");
  });
});

describe("destroyLogo", () => {
  it("destroys the public id with invalidate", async () => {
    mocks.destroy.mockResolvedValue({});
    await destroyLogo("u", "e");
    expect(mocks.destroy).toHaveBeenCalledWith("upload/u/e", {
      invalidate: true,
    });
  });

  it("never throws, logs instead", async () => {
    mocks.destroy.mockRejectedValue(new Error("boom"));
    await expect(destroyLogo("u", "e")).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });
});

describe("destroyUserLogos", () => {
  it("deletes by user prefix", async () => {
    mocks.deleteByPrefix.mockResolvedValue({});
    await destroyUserLogos("u");
    expect(mocks.deleteByPrefix).toHaveBeenCalledWith("upload/u/", {
      invalidate: true,
    });
  });

  it("never throws, logs instead", async () => {
    mocks.deleteByPrefix.mockRejectedValue(new Error("boom"));
    await expect(destroyUserLogos("u")).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });
});

describe("listLogoPublicIds", () => {
  it("follows next_cursor over pages", async () => {
    mocks.resources
      .mockResolvedValueOnce({
        resources: [{ public_id: "upload/a/b", created_at: "2026-12-01T10:00:00Z" }],
        next_cursor: "c1",
      })
      .mockResolvedValueOnce({ resources: [{ public_id: "upload/c/d", created_at: "2026-12-02T10:00:00Z" }] });
    expect(await listLogoPublicIds()).toEqual([
      { publicId: "upload/a/b", createdAt: "2026-12-01T10:00:00Z" },
      { publicId: "upload/c/d", createdAt: "2026-12-02T10:00:00Z" },
    ]);
    expect(mocks.resources).toHaveBeenNthCalledWith(1, {
      type: "upload",
      prefix: "upload/",
      max_results: 500,
    });
    expect(mocks.resources).toHaveBeenNthCalledWith(2, {
      type: "upload",
      prefix: "upload/",
      max_results: 500,
      next_cursor: "c1",
    });
  });
});
