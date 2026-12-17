import { err } from "@/i18n/errors";
import { destroyLogo, isCloudinaryConfigured, listLogoPublicIds, uploadLogo } from "@/lib/cloudinary-logo";
import {
  detectLogoImageType,
  isLogoUploadAllowed,
  LOGO_MAX_UPLOAD_BYTES,
  parseLogoPublicId,
} from "@/lib/event-logo";
import { paymentMode } from "@/lib/payments";
import { getAllLogoRefs, getEventLogoInfo, setEventLogo } from "@/repositories/event-repository";
import type { EventServiceResult } from "@/services/event-service";
import { denyIfOver } from "@/services/event-lifecycle-service";

const NOT_FOUND_ERROR = err("eventNotFound");

// The own logo is part of a paid event. The browser already cropped and
// scaled the file; everything is checked again here, and nothing reaches
// Cloudinary unchecked.
export async function uploadEventLogo(
  eventId: string,
  ownerId: string,
  input: { file: Blob | null; rightsConfirmed: boolean },
): Promise<EventServiceResult<{ logoUrl: string }>> {
  const info = await getEventLogoInfo(eventId, ownerId);
  if (!info) return { ok: false, status: 404, error: NOT_FOUND_ERROR };

  const over = await denyIfOver(eventId);
  if (over) return over;

  if (info.plan !== "paid") {
    return { ok: false, status: 403, error: err("logoPaidOnly") };
  }
  if (!input.rightsConfirmed) {
    return { ok: false, status: 400, error: err("logoRightsRequired") };
  }
  if (!input.file) {
    return { ok: false, status: 400, error: err("logoInvalidType") };
  }
  if (input.file.size > LOGO_MAX_UPLOAD_BYTES) {
    return { ok: false, status: 400, error: err("logoTooLarge") };
  }
  const bytes = new Uint8Array(await input.file.arrayBuffer());
  const type = detectLogoImageType(bytes);
  if (!type) {
    return { ok: false, status: 400, error: err("logoInvalidType") };
  }

  if (!isLogoUploadAllowed(paymentMode(), process.env.VERCEL_ENV)) {
    return { ok: false, status: 403, error: err("logoUploadUnavailable") };
  }
  if (!isCloudinaryConfigured()) {
    return { ok: false, status: 503, error: err("logoUploadUnavailable") };
  }

  // Same public id every time: a new upload replaces the old image. The
  // returned secure_url carries the new version, so no stale CDN copy shows.
  const logoUrl = await uploadLogo(bytes, type, ownerId, eventId);
  const saved = await setEventLogo(eventId, ownerId, logoUrl, new Date());
  if (!saved) return { ok: false, status: 404, error: NOT_FOUND_ERROR };
  return { ok: true, data: { logoUrl } };
}

// Always allowed (also on a free event or one that is over). The database
// goes first; a failed Cloudinary cleanup is only logged.
export async function removeEventLogo(
  eventId: string,
  ownerId: string,
): Promise<EventServiceResult<{ ok: true }>> {
  const info = await getEventLogoInfo(eventId, ownerId);
  if (!info) return { ok: false, status: 404, error: NOT_FOUND_ERROR };
  if (info.logoUrl === null) return { ok: true, data: { ok: true } };

  const cleared = await setEventLogo(eventId, ownerId, null, null);
  if (!cleared) return { ok: false, status: 404, error: NOT_FOUND_ERROR };
  await destroyLogo(ownerId, eventId);
  return { ok: true, data: { ok: true } };
}

// Images younger than this are never swept: an upload may be between the
// Cloudinary call and the database save.
const SWEEP_MIN_AGE_MS = 60 * 60 * 1000;

// Daily safety net: destroys every uploaded image whose event is gone or no
// longer has this logo (failed cleanup, account deleted, crash between
// upload and save). Returns how many images were destroyed. Public ids that
// are not ours (no upload/<user>/<event> shape) are left alone. Cloudinary is
// listed BEFORE the database references are read, and young images are
// skipped, so an upload in flight is not mistaken for an orphan.
export async function sweepOrphanLogos(): Promise<number> {
  const assets = await listLogoPublicIds();
  const refs = await getAllLogoRefs();
  const events = new Map(refs.map((ref) => [ref.id, ref.logoUrl]));
  const youngerThan = Date.now() - SWEEP_MIN_AGE_MS;
  let swept = 0;
  for (const { publicId, createdAt } of assets) {
    const parsed = parseLogoPublicId(publicId);
    if (!parsed) continue;
    const created = Date.parse(createdAt);
    if (!Number.isNaN(created) && created > youngerThan) continue;
    const logoUrl = events.get(parsed.eventId);
    if (logoUrl && logoUrl.includes(`/${publicId}.`)) continue;
    await destroyLogo(parsed.userId, parsed.eventId);
    swept += 1;
  }
  return swept;
}
