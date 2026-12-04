import { LOGO_PATH, LOGO_VIEWBOX } from "@/lib/logo";

// Inline SVG logo: no download, sharp at every size, coloured via CSS
// (currentColor) - see .site-logo in globals.css.
export function GastzillaLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox={LOGO_VIEWBOX} aria-hidden="true" focusable="false" className={className}>
      <path fill="currentColor" fillRule="evenodd" d={LOGO_PATH} />
    </svg>
  );
}
