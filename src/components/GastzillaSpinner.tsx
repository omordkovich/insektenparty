import { useId, type CSSProperties } from "react";
import {
  SPINNER_BAR_CLIP,
  SPINNER_BAR_LINE,
  SPINNER_G,
  SPINNER_G_LINE,
  SPINNER_SPIKES,
  SPINNER_VIEWBOX,
} from "@/lib/logo-spinner";

type GastzillaSpinnerProps = {
  /** Width in px (height follows). */
  size?: number;
  /** Accessible text. Leave it out when visible text next to the spinner
   *  already says what is loading - the spinner is then decorative. */
  label?: string;
  /** The spinner fades in only after this many ms, so quick loads don't
   *  flash it. */
  delayMs?: number;
  className?: string;
};

// Loading indicator: the logo's G being drawn, its spikes popping out, then
// everything played back. Colour follows the header logo (--logo, on event
// pages the design's --leaf-dark) - see .gz-spinner in globals.css.
export function GastzillaSpinner({ size = 64, label, delayMs = 250, className = "" }: GastzillaSpinnerProps) {
  // Masks/clip paths are referenced by id - unique per instance.
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const style = {
    "--gz-size": `${size}px`,
    "--gz-appear": `${delayMs}ms`,
  } as CSSProperties;

  return (
    <span
      className={`gz-spinner ${className}`.trim()}
      style={style}
      {...(label ? { role: "status", "aria-label": label } : { "aria-hidden": true })}
    >
      <svg viewBox={SPINNER_VIEWBOX} aria-hidden="true" focusable="false">
        <defs>
          <clipPath id={`${id}-bar`}>
            <polygon points={SPINNER_BAR_CLIP} />
          </clipPath>
          <mask id={`${id}-mbar`} maskUnits="userSpaceOnUse" x="-20" y="10" width="300" height="370">
            <path className="gz-draw gz-draw-bar" pathLength={1} strokeWidth={74} d={SPINNER_BAR_LINE} />
          </mask>
          <mask id={`${id}-mg`} maskUnits="userSpaceOnUse" x="-20" y="10" width="300" height="370">
            <path
              className="gz-draw gz-draw-g"
              pathLength={1}
              strokeWidth={96}
              strokeLinejoin="round"
              d={SPINNER_G_LINE}
            />
          </mask>
        </defs>
        <path className="gz-ghost" d={SPINNER_G} />
        <g className="gz-whole">
          {SPINNER_SPIKES.map((d, index) => (
            <path key={index} className={`gz-spike gz-s${index + 1}`} d={d} />
          ))}
          <path mask={`url(#${id}-mg)`} d={SPINNER_G} />
          <g mask={`url(#${id}-mbar)`}>
            <path clipPath={`url(#${id}-bar)`} d={SPINNER_G} />
          </g>
        </g>
      </svg>
    </span>
  );
}
