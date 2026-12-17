// Own logo: the visible part the host picks under the circle mask. All the
// math of the crop tool lives here (the component only draws and listens).
// The crop is a square in original image pixels; the circle is only a mask.
import { LOGO_SIZE } from "@/lib/event-logo";

/** A square in original pixels, x/y = its top left corner. */
export type Crop = { x: number; y: number; size: number };

/** The closest zoom: at least this many original pixels (else too blurry). */
export const MIN_CROP = 64;

export type CropSizeRange = { min: number; max: number };

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// From MIN_CROP (or the whole image, if it is smaller) to the shorter edge:
// the picture always fills the circle, no empty borders.
export function cropSizeRange(srcW: number, srcH: number): CropSizeRange {
  const max = Math.min(srcW, srcH);
  return { min: Math.min(MIN_CROP, max), max };
}

/** The largest centered square. */
export function initialCrop(srcW: number, srcH: number): Crop {
  const size = Math.min(srcW, srcH);
  return { x: (srcW - size) / 2, y: (srcH - size) / 2, size };
}

/** The size within its range, the square fully inside the image. */
export function clampCrop(crop: Crop, srcW: number, srcH: number): Crop {
  const { min, max } = cropSizeRange(srcW, srcH);
  const size = clamp(crop.size, min, max);
  return {
    x: clamp(crop.x, 0, srcW - size),
    y: clamp(crop.y, 0, srcH - size),
    size,
  };
}

/** factor > 1 zooms in, < 1 out - around the square's middle. */
export function zoomCrop(crop: Crop, factor: number, srcW: number, srcH: number): Crop {
  const { min, max } = cropSizeRange(srcW, srcH);
  const size = clamp(crop.size / factor, min, max);
  const centerX = crop.x + crop.size / 2;
  const centerY = crop.y + crop.size / 2;
  return clampCrop({ x: centerX - size / 2, y: centerY - size / 2, size }, srcW, srcH);
}

/** Dragging by (dx, dy) view pixels in a view `viewSize` wide: the picture
 *  follows the pointer, so the square moves the other way. */
export function panCrop(
  crop: Crop,
  dx: number,
  dy: number,
  viewSize: number,
  srcW: number,
  srcH: number,
): Crop {
  const scale = crop.size / viewSize;
  return clampCrop({ x: crop.x - dx * scale, y: crop.y - dy * scale, size: crop.size }, srcW, srcH);
}

// The zoom slider (0 = whole image, 1 = closest): even steps in zoom, not
// in pixels, so a 4000 px photo does not use up the slider in the first bit.
export function zoomToSize(zoom: number, range: CropSizeRange): number {
  if (range.max <= range.min) return range.max;
  return range.max * (range.min / range.max) ** clamp(zoom, 0, 1);
}

export function sizeToZoom(size: number, range: CropSizeRange): number {
  if (range.max <= range.min) return 0;
  return clamp(Math.log(range.max / size) / Math.log(range.max / range.min), 0, 1);
}

/** Edge of the exported square: at most LOGO_SIZE, small crops not scaled up. */
export function cropOutputSize(crop: Crop): number {
  return Math.min(Math.round(crop.size), LOGO_SIZE);
}
