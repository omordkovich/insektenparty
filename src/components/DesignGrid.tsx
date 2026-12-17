"use client";

import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { isThemeSelectable } from "@/lib/features";
import { THEME_ASSETS, THEME_CLASS_NAMES, THEME_LABELS, themeCardLabel, type ThemeKey } from "@/lib/theme-presets";
import { LockIcon } from "./EditIcons";

const THEME_KEYS = Object.keys(THEME_LABELS) as ThemeKey[];

// Height of the side graphic on a design card, relative to the card. Most
// side graphics fill their width; natur's plants hug the very right edge,
// so it is shown larger.
const SIDE_GRAPHIC_HEIGHT: Partial<Record<ThemeKey, string>> = { natur: "h-[320%]" };

type DesignGridProps = {
  selected: ThemeKey;
  /** The designs this event may use. */
  unlockedThemes: readonly ThemeKey[];
  /** Edit mode: the event's current design stays selectable even when
   *  locked (grandfathered). */
  originalTheme?: ThemeKey;
  disabled: boolean;
  onPickAction: (theme: ThemeKey) => void;
  /** A locked design was clicked: its "Design freischalten" dialog. */
  onLockedAction: (theme: ThemeKey) => void;
};

// Design cards (create dialog and design dialog): each one a small preview
// in the design's own colors - its background gradient, its logo (as on the
// invitation) and right side graphic. The theme class sits on an inner
// layer, so the selection ring keeps the page's colors.
export function DesignGrid({
  selected,
  unlockedThemes,
  originalTheme,
  disabled,
  onPickAction,
  onLockedAction,
}: DesignGridProps) {
  const t = useTranslations("eventDialog");
  const locale = useLocale();

  return (
    <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {THEME_KEYS.map((key) => {
        const selectable = isThemeSelectable(unlockedThemes, key, originalTheme);
        const sideGraphic = THEME_ASSETS[key].plantsRight;
        const isSelected = selected === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => (selectable ? onPickAction(key) : onLockedAction(key))}
            disabled={disabled}
            aria-pressed={isSelected}
            aria-disabled={!selectable || undefined}
            className={`relative h-24 overflow-hidden rounded-2xl text-left shadow-sm ring-offset-2 ring-offset-surface transition hover:-translate-y-0.5 hover:shadow-md ${
              isSelected ? "ring-3 ring-leaf" : "ring-1 ring-leaf/20"
            }`}
          >
            <span className={`${THEME_CLASS_NAMES[key]} theme-card absolute inset-0 block`}>
              <span className="theme-card-bg absolute inset-0 block" aria-hidden="true" />
              {sideGraphic ? (
                // Side graphics are tall (1:2) with the motif at the bottom:
                // shown 1.5x the card height (SIDE_GRAPHIC_HEIGHT), anchored
                // bottom right - the card cuts off the empty top.
                <span
                  className={`absolute right-0 bottom-0 block aspect-1/2 ${SIDE_GRAPHIC_HEIGHT[key] ?? "h-[150%]"}`}
                  aria-hidden="true"
                >
                  <Image src={sideGraphic} alt="" fill sizes="80px" className="object-contain object-bottom-right" />
                </span>
              ) : null}
              {/* Title centred between logo and side graphic: the spacer
                  on the right is as wide as the graphic. */}
              <span className="relative flex h-full items-center gap-1.5 p-2.5">
                <Image
                  src={THEME_ASSETS[key].logo}
                  alt=""
                  width={68}
                  height={68}
                  className="h-17 w-17 shrink-0 object-contain"
                />
                <span className="min-w-0 flex-1 text-center font-display text-sm leading-tight font-semibold hyphens-auto text-ink">
                  {themeCardLabel(key, locale)}
                  {selectable ? null : <span className="sr-only"> {t("gesperrt")}</span>}
                </span>
                <span className={`block shrink-0 ${sideGraphic ? "w-11" : "w-3"}`} aria-hidden="true" />
              </span>
            </span>
            {selectable ? null : (
              <span className="absolute top-1.5 right-1.5 rounded-full bg-surface p-1 text-leaf-dark shadow-sm">
                <LockIcon />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
