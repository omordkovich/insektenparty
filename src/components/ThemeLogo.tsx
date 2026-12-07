import Image from "next/image";
import { needsLogoTile, THEME_ASSETS, THEME_CLASS_NAMES, type ThemeKey } from "@/lib/theme-presets";

type ThemeLogoProps = {
  theme: ThemeKey;
  /** Rendered size in px (square). */
  size: number;
  /** Size/spacing classes for the square slot, e.g. "h-24 w-24". */
  className?: string;
};

// A design's logo on a neutral page (design cards, occasion pages). The
// colour designs' G is drawn in the design's text colour - light on the
// dark ones - so it sits on a small tile in the design's own gradient
// (theme class + .theme-card-bg, like the design cards in the event
// dialog). Other designs bring their own picture.
export function ThemeLogo({ theme, size, className = "" }: ThemeLogoProps) {
  const image = (padding: string) => (
    <Image
      src={THEME_ASSETS[theme].logo}
      alt=""
      width={size}
      height={size}
      className={`h-full w-full object-contain ${padding}`}
    />
  );
  if (!needsLogoTile(theme)) return <span className={`block ${className}`}>{image("")}</span>;
  return (
    <span
      className={`${THEME_CLASS_NAMES[theme]} theme-card theme-card-bg block overflow-hidden rounded-2xl shadow-sm ring-1 ring-black/5 ${className}`}
    >
      {image("p-[14%]")}
    </span>
  );
}
