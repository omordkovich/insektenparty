"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { hexToHsv, hsvToHex } from "@/lib/event-style";

type ColorWheelProps = {
  value: string;
  /** Which color this wheel picks ("Hauptfarbe" ...), for screen readers. */
  label: string;
  /** Every move. */
  onChangeAction: (hex: string) => void;
};

const SIZE = 176;
const RADIUS = SIZE / 2;

type Hsv = { h: number; s: number; v: number };

// "Schriften & Farben": a color wheel with a freely movable point (hue =
// angle, saturation = distance from the white centre) and a brightness
// slider below - like Photoshop's, without showing any values. Mouse and
// touch via pointer events (touch-action: none keeps the page from
// scrolling while dragging); the point also takes the arrow keys.
export function ColorWheel({ value, label, onChangeAction }: ColorWheelProps) {
  const t = useTranslations("eventDialog");
  const wheelRef = useRef<HTMLDivElement>(null);
  // Kept as HSV: a grey or black has no hue of its own, but the point must
  // not jump to red while the brightness slider moves.
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value));
  const dragging = useRef(false);

  function update(next: Hsv) {
    setHsv(next);
    onChangeAction(hsvToHex(next.h, next.s, next.v));
  }

  function pickAt(event: PointerEvent<HTMLDivElement>) {
    const box = wheelRef.current?.getBoundingClientRect();
    if (!box) return;
    const dx = event.clientX - (box.left + box.width / 2);
    const dy = event.clientY - (box.top + box.height / 2);
    const h = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
    const s = Math.min(1, Math.hypot(dx, dy) / (box.width / 2));
    // Picking a color on a black slider would show nothing: lift it.
    update({ h, s, v: hsv.v < 0.15 ? 0.6 : hsv.v });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step: Partial<Record<string, Partial<Hsv>>> = {
      ArrowLeft: { h: (hsv.h + 355) % 360 },
      ArrowRight: { h: (hsv.h + 5) % 360 },
      ArrowUp: { s: Math.min(1, hsv.s + 0.05) },
      ArrowDown: { s: Math.max(0, hsv.s - 0.05) },
    };
    const change = step[event.key];
    if (!change) return;
    event.preventDefault();
    update({ ...hsv, ...change });
  }

  const angle = (hsv.h * Math.PI) / 180;
  const pointX = RADIUS + Math.sin(angle) * hsv.s * RADIUS;
  const pointY = RADIUS - Math.cos(angle) * hsv.s * RADIUS;
  const fullColor = hsvToHex(hsv.h, hsv.s, 1);

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        ref={wheelRef}
        className="relative cursor-crosshair rounded-full shadow-inner"
        style={{
          width: SIZE,
          height: SIZE,
          touchAction: "none",
          background:
            "radial-gradient(circle closest-side, #ffffff, rgba(255,255,255,0) 100%), conic-gradient(#ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)",
        }}
        onPointerDown={(event) => {
          dragging.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          pickAt(event);
        }}
        onPointerMove={(event) => {
          if (dragging.current) pickAt(event);
        }}
        onPointerUp={() => {
          dragging.current = false;
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
      >
        {/* The brightness darkens the whole wheel, so it shows what the
            slider below does. */}
        <div
          className="pointer-events-none absolute inset-0 rounded-full bg-black"
          style={{ opacity: 1 - hsv.v }}
          aria-hidden="true"
        />
        <div
          role="slider"
          tabIndex={0}
          aria-label={`${label}: ${t("colorWheel")}`}
          aria-valuemin={0}
          aria-valuemax={359}
          aria-valuenow={Math.round(hsv.h)}
          onKeyDown={onKeyDown}
          className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.5),0_1px_4px_rgba(0,0,0,0.4)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
          style={{ left: pointX, top: pointY, background: value }}
        />
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={Math.round(hsv.v * 100)}
        aria-label={`${label}: ${t("brightness")}`}
        onChange={(event) => update({ ...hsv, v: Number(event.target.value) / 100 })}
        className="h-3 w-44 cursor-pointer appearance-none rounded-full"
        style={{ background: `linear-gradient(to right, #000000, ${fullColor})` }}
      />
    </div>
  );
}
