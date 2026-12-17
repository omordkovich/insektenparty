"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { LOGO_SIZE } from "@/lib/event-logo";
import { cropSizeRange, panCrop, sizeToZoom, zoomCrop, zoomToSize, type Crop } from "@/lib/logo-crop";

type LogoCropperProps = {
  bitmap: ImageBitmap;
  crop: Crop;
  /** Every move. */
  onChangeAction: (crop: Crop) => void;
};

// The field shows exactly the crop square, as big as the logo on the page.
const VIEW = LOGO_SIZE;
// Arrow keys move the picture by this share of the field, +/- zoom by this factor.
const KEY_STEP = 0.02;
const KEY_ZOOM = 1.1;
const SLIDER_STEPS = 1000;

type Drag = { pointerId: number; startX: number; startY: number; startCrop: Crop };

// "Eigenes Logo": the picture under a circle mask (outside darkened), moved
// by dragging (mouse and touch via pointer events, touch-action: none keeps
// the page still) and zoomed by the slider below - like the color wheel.
// The arrow keys move it, + and - zoom. All math in lib/logo-crop.ts.
export function LogoCropper({ bitmap, crop, onChangeAction }: LogoCropperProps) {
  const t = useTranslations("logoDialog");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag | null>(null);
  const range = cropSizeRange(bitmap.width, bitmap.height);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const edge = Math.round(VIEW * (window.devicePixelRatio || 1));
    if (canvas.width !== edge) {
      canvas.width = edge;
      canvas.height = edge;
    }
    context.clearRect(0, 0, edge, edge);
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, crop.x, crop.y, crop.size, crop.size, 0, 0, edge, edge);
    // Darken everything outside the circle.
    context.fillStyle = "rgba(0, 0, 0, 0.55)";
    context.beginPath();
    context.rect(0, 0, edge, edge);
    context.arc(edge / 2, edge / 2, edge / 2, 0, Math.PI * 2);
    context.fill("evenodd");
    context.strokeStyle = "rgba(255, 255, 255, 0.9)";
    context.lineWidth = Math.max(1, edge / VIEW);
    context.beginPath();
    context.arc(edge / 2, edge / 2, edge / 2 - context.lineWidth / 2, 0, Math.PI * 2);
    context.stroke();
  }, [bitmap, crop]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, startCrop: crop };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    // The field may be drawn smaller than VIEW (zoomed page): measure it.
    const viewSize = event.currentTarget.getBoundingClientRect().width || VIEW;
    onChangeAction(
      panCrop(
        current.startCrop,
        event.clientX - current.startX,
        event.clientY - current.startY,
        viewSize,
        bitmap.width,
        bitmap.height,
      ),
    );
  }

  function endDrag() {
    drag.current = null;
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = VIEW * KEY_STEP;
    const moves: Partial<Record<string, [number, number]>> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    let next: Crop | null = null;
    if (move) next = panCrop(crop, move[0], move[1], VIEW, bitmap.width, bitmap.height);
    else if (event.key === "+" || event.key === "=") next = zoomCrop(crop, KEY_ZOOM, bitmap.width, bitmap.height);
    else if (event.key === "-" || event.key === "_") next = zoomCrop(crop, 1 / KEY_ZOOM, bitmap.width, bitmap.height);
    if (!next) return;
    event.preventDefault();
    onChangeAction(next);
  }

  function onZoom(value: number) {
    const size = zoomToSize(value / SLIDER_STEPS, range);
    onChangeAction(zoomCrop(crop, crop.size / size, bitmap.width, bitmap.height));
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        role="group"
        tabIndex={0}
        aria-label={t("cropArea")}
        className="relative cursor-grab overflow-hidden rounded-xl bg-leaf/10 active:cursor-grabbing focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
        style={{ width: VIEW, maxWidth: "100%", aspectRatio: "1", touchAction: "none" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
      >
        <canvas ref={canvasRef} className="block h-full w-full" aria-hidden="true" />
      </div>
      <input
        type="range"
        min={0}
        max={SLIDER_STEPS}
        step={1}
        value={Math.round(sizeToZoom(crop.size, range) * SLIDER_STEPS)}
        disabled={range.max <= range.min}
        aria-label={t("zoom")}
        onChange={(event) => onZoom(Number(event.target.value))}
        className="w-56 cursor-pointer accent-[var(--leaf-dark)] disabled:cursor-default disabled:opacity-40"
      />
    </div>
  );
}
