// Cloudinary adapter for the own logo of a paid event. Credentials come from
// the server env CLOUDINARY_URL (read by the SDK). Delete helpers never throw:
// a failed cleanup is logged and must not block the database change.
import { v2 as cloudinary } from "cloudinary";
import {
  LOGO_SIZE,
  logoFolderPrefix,
  logoPublicId,
  type LogoImageType,
} from "@/lib/event-logo";

cloudinary.config({ secure: true });

export function isCloudinaryConfigured(): boolean {
  return !!process.env.CLOUDINARY_URL;
}

// Stores the logo as WebP (q_auto:eco, never upscaled) and returns the
// secure_url, which contains the /v<version>/ segment.
export async function uploadLogo(
  bytes: Uint8Array,
  type: LogoImageType,
  userId: string,
  eventId: string,
): Promise<string> {
  const dataUri = `data:image/${type};base64,${Buffer.from(bytes).toString("base64")}`;
  const result = await cloudinary.uploader.upload(dataUri, {
    public_id: logoPublicId(userId, eventId),
    overwrite: true,
    invalidate: true,
    resource_type: "image",
    format: "webp",
    transformation: [
      { crop: "limit", width: LOGO_SIZE, height: LOGO_SIZE, quality: "auto:eco" },
    ],
  });
  return result.secure_url as string;
}

export async function destroyLogo(
  userId: string,
  eventId: string,
): Promise<void> {
  try {
    await cloudinary.uploader.destroy(logoPublicId(userId, eventId), {
      invalidate: true,
    });
  } catch (error) {
    console.error("Cloudinary: deleting event logo failed", error);
  }
}

export async function destroyUserLogos(userId: string): Promise<void> {
  try {
    await cloudinary.api.delete_resources_by_prefix(logoFolderPrefix(userId), {
      invalidate: true,
    });
  } catch (error) {
    console.error("Cloudinary: deleting user logos failed", error);
  }
}

// All logo public ids in the account with their creation time (ISO string),
// for the orphan cleanup.
export async function listLogoPublicIds(): Promise<{ publicId: string; createdAt: string }[]> {
  const ids: { publicId: string; createdAt: string }[] = [];
  let nextCursor: string | undefined;
  do {
    const page = await cloudinary.api.resources({
      type: "upload",
      prefix: "upload/",
      max_results: 500,
      ...(nextCursor ? { next_cursor: nextCursor } : {}),
    });
    for (const resource of page.resources ?? []) {
      ids.push({ publicId: resource.public_id, createdAt: resource.created_at });
    }
    nextCursor = page.next_cursor;
  } while (nextCursor);
  return ids;
}
