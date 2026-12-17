// Own logo of a paid event: constants, magic-byte check, Cloudinary public id
// helpers and the upload gate. Free of Next.js; Cloudinary access lives in
// separate modules.
import type { PaymentMode } from "@/lib/payments";

// Edge of the stored square logo (never upscaled, smaller crops stay smaller).
export const LOGO_SIZE = 256;
// Server limit for the (already cropped and scaled) upload.
export const LOGO_MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
// The browser accepts originals up to this size and crops them down.
export const LOGO_MAX_ORIGINAL_BYTES = 10 * 1024 * 1024;

export type LogoImageType = "png" | "jpeg";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  return (
    bytes.length >= signature.length &&
    signature.every((value, index) => bytes[index] === value)
  );
}

// Decides by content, never by file name or declared type.
export function detectLogoImageType(bytes: Uint8Array): LogoImageType | null {
  if (startsWith(bytes, PNG_SIGNATURE)) return "png";
  if (startsWith(bytes, JPEG_SIGNATURE)) return "jpeg";
  return null;
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const PUBLIC_ID_PATTERN = new RegExp(`^upload/(${UUID})/(${UUID})$`, "i");

export function logoPublicId(userId: string, eventId: string): string {
  return `upload/${userId}/${eventId}`;
}

export function logoFolderPrefix(userId: string): string {
  return `upload/${userId}/`;
}

export function parseLogoPublicId(
  publicId: string,
): { userId: string; eventId: string } | null {
  const match = PUBLIC_ID_PATTERN.exec(publicId);
  return match ? { userId: match[1], eventId: match[2] } : null;
}

// Uploads need real payments (moderation by reports is only acceptable then);
// everywhere except production (dev, preview) they are open for testing.
export function isLogoUploadAllowed(
  mode: PaymentMode,
  vercelEnv: string | undefined,
): boolean {
  return mode === "stripe" || vercelEnv !== "production";
}

// The logo an event really shows: only a paid event displays its own logo (a
// free event keeps a stored one hidden, e.g. after a refund).
export function displayedLogoUrl(event: { plan: string; logoUrl: string | null }): string | null {
  return event.plan === "paid" ? event.logoUrl : null;
}

// What a report is about ("Verstoß melden"): the host's own logo, the event
// texts, the guest list or anything else.
export const REPORT_TARGETS = ["logo", "texts", "guests", "other"] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];

export const LOGO_REPORT_REASONS = [
  "illegal",
  "copyright",
  "personal_rights",
  "other",
] as const;
export type LogoReportReason = (typeof LOGO_REPORT_REASONS)[number];

// "Verstoß melden": the reporter's explanation must say something real.
export const LOGO_REPORT_DETAILS_MIN = 10;
export const LOGO_REPORT_DETAILS_MAX = 1000;
// "Was wurde entfernt?": the admin's note to the host after content was removed.
export const REMOVED_NOTE_MIN = 3;
export const REMOVED_NOTE_MAX = 500;
// The admin link in the report mail works this many days.
export const LOGO_REPORT_LINK_VALID_DAYS = 30;
