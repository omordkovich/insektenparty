"use client";

import { loadImage } from "@/lib/canvas-image";
import { CARD, type CardBlock, type CardRole, layoutInvitationCard, parseShadow } from "@/lib/invitation-card";
import { qrSvgMarkup, type QrCode } from "@/lib/qr-svg";

export type CardRenderOptions = {
  qr: QrCode;
  blocks: CardBlock[];
  /** The design's heading colour (--leaf-dark) and card colour
   *  (--surface-solid), as for the QR picture: text and code. */
  color: string;
  background: string;
  /** The design's page background (--bg-top/-mid/-bottom), its
   *  translucent container surface (--surface), the container's edge
   *  colour (--leaf, drawn at 20 %) and shadow (--shadow). Missing values
   *  fall back to the card colour and no edge or shadow. */
  page?: { top: string; mid: string; bottom: string };
  surface?: string;
  edge?: string;
  shadow?: string;
  /** CSS font families of the design's headings and body text. */
  displayFont: string;
  bodyFont: string;
  /** Weight of the design's headings (e.g. "700"). */
  displayWeight?: string;
  leftSrc?: string;
  rightSrc?: string;
};

const SMALL_OPACITY = 0.75;
/** The container's edge on the page: --leaf at 20 % (border-leaf/20). */
const EDGE_OPACITY = 0.2;
const EDGE_WIDTH = 2;

/** The same colour, fully transparent - a gradient from "transparent"
 *  would pass through grey. Resolved by the canvas itself, so any CSS
 *  colour works. */
function withAlpha(color: string, alpha: number): string {
  const probe = document.createElement("canvas").getContext("2d");
  if (!probe) return "transparent";
  probe.fillStyle = color;
  const resolved = probe.fillStyle; // "#rrggbb" or "rgba(...)"
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(resolved);
  if (hex) return `rgba(${parseInt(hex[1], 16)}, ${parseInt(hex[2], 16)}, ${parseInt(hex[3], 16)}, ${alpha})`;
  return resolved.replace(/rgba?\(([^,]+),([^,]+),([^,)]+)(?:,[^)]+)?\)/, `rgba($1,$2,$3, ${alpha})`);
}

function font(role: CardRole, size: number, { displayFont, bodyFont, displayWeight = "700" }: CardRenderOptions) {
  if (role === "title") return `${displayWeight} ${size}px ${displayFont}`;
  if (role === "fact") return `700 ${size}px ${bodyFont}`;
  if (role === "small") return `600 ${size}px ${bodyFont}`;
  return `400 ${size}px ${bodyFont}`;
}

// A graphic that doesn't load (network, blocked) is left out: the card is
// still worth having without it.
async function optionalImage(src: string | undefined): Promise<HTMLImageElement | null> {
  if (!src) return null;
  try {
    return await loadImage(src, "anonymous");
  } catch {
    return null;
  }
}

/** The card -> canvas -> PNG blob, all in the browser. */
export async function renderInvitationCard(options: CardRenderOptions): Promise<Blob> {
  const { qr, blocks, color, background } = options;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("no canvas");

  // The design fonts may not be loaded yet if nothing on the page used them.
  try {
    await Promise.all(
      (["title", "fact", "wording", "small"] as const).map((role) => document.fonts.load(font(role, 40, options))),
    );
  } catch {
    // Falls back to the next font in the stack.
  }

  const measure = (text: string, role: CardRole, fontSize: number) => {
    context.font = font(role, fontSize, options);
    return context.measureText(text).width;
  };
  const layout = layoutInvitationCard(blocks, measure);
  const qrItem = layout.items.find((item) => item.kind === "qr");
  const [left, right, qrImage] = await Promise.all([
    optionalImage(options.leftSrc),
    optionalImage(options.rightSrc),
    qrItem
      ? loadImage(
          `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvgMarkup(qr, { pixels: qrItem.size, color, background }))}`,
        )
      : null,
  ]);

  canvas.width = CARD.width;
  canvas.height = CARD.height;
  // Resizing the canvas resets its state.
  // The page background: the design's gradient from top to bottom.
  const { page } = options;
  if (page?.top && page.mid && page.bottom) {
    const gradient = context.createLinearGradient(0, 0, 0, CARD.height);
    gradient.addColorStop(0, page.top);
    gradient.addColorStop(0.42, page.mid);
    gradient.addColorStop(1, page.bottom);
    context.fillStyle = gradient;
  } else {
    context.fillStyle = background;
  }
  context.fillRect(0, 0, CARD.width, CARD.height);

  // The side graphics whole, anchored at the bottom corners like on the
  // event page and always reaching the top: they may overlap in the middle,
  // behind the box, rather than leave the top of the card empty.
  for (const [image, side] of [
    [left, "left"],
    [right, "right"],
  ] as const) {
    if (!image?.naturalWidth || !image.naturalHeight) continue;
    const scale = CARD.height / image.naturalHeight;
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    context.drawImage(image, side === "left" ? 0 : CARD.width - width, CARD.height - height, width, height);
  }

  // The text's box: the design's translucent container surface with its
  // edge and shadow, over the graphics.
  const { box } = layout;
  const shadow = parseShadow(options.shadow);
  context.save();
  context.beginPath();
  context.roundRect(box.x, box.y, box.width, box.height, CARD.radius);
  if (shadow) {
    context.shadowOffsetX = shadow.x;
    context.shadowOffsetY = shadow.y;
    context.shadowBlur = shadow.blur;
    context.shadowColor = shadow.color;
  }
  context.fillStyle = options.surface || withAlpha(background, 0.85);
  context.fill();
  context.restore();
  if (options.edge) {
    context.beginPath();
    context.roundRect(box.x, box.y, box.width, box.height, CARD.radius);
    context.strokeStyle = withAlpha(options.edge, EDGE_OPACITY);
    context.lineWidth = EDGE_WIDTH;
    context.stroke();
  }

  const centre = layout.column.x + layout.column.width / 2;
  context.fillStyle = color;
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (const item of layout.items) {
    if (item.kind === "qr") {
      if (qrImage) context.drawImage(qrImage, centre - item.size / 2, item.top, item.size, item.size);
      continue;
    }
    context.font = font(item.role, item.fontSize, options);
    context.globalAlpha = item.role === "small" ? SMALL_OPACITY : 1;
    item.lines.forEach((line, index) => {
      context.fillText(line, centre, item.top + (index + 0.5) * item.lineHeight);
    });
  }
  context.globalAlpha = 1;

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no blob"))), "image/png");
  });
}
