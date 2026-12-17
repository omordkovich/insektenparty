"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { Locale } from "@/i18n/config";
import type { EventPlan } from "@/lib/event-plan";
import type { EventStyle } from "@/lib/event-style";
import type { GuestCheckbox } from "@/lib/guest-checkboxes";
import type { UnlockContext } from "@/lib/products";
import type { ThemeKey } from "@/lib/theme-presets";
import { DesignDialog } from "./DesignDialog";
import { GearIcon, PaletteIcon, TypeIcon } from "./EditIcons";
import { EventDialog } from "./EventDialog";
import { EDIT_ICON_BUTTON_CLASS } from "./InlineEditShell";
import { StyleDialog } from "./StyleDialog";

export type EventOwnerToolbarProps = {
  eventId: string;
  theme: ThemeKey;
  /** The designs this event may use (all of them for a paid event). */
  unlockedThemes: ThemeKey[];
  accessPassword: string | null;
  maxGuests: number | null;
  guestCheckboxes: GuestCheckbox[];
  language: Locale;
  /** "Ohne GASTZILLA-Hinweis" already bought. */
  badgeHidden: boolean;
  unlock: UnlockContext;
  /** "Schriften & Farben" are part of a paid event. */
  plan: EventPlan;
  style: EventStyle;
  className?: string;
};

type OpenDialog = "designs" | "style" | "settings" | null;

// Owner only, next to the event logo: three stacked icons - "Designs",
// "Schriften & Farben" and "Einstellungen" - each with its own dialog.
export function EventOwnerToolbar({
  eventId,
  theme,
  unlockedThemes,
  accessPassword,
  maxGuests,
  guestCheckboxes,
  language,
  badgeHidden,
  unlock,
  plan,
  style,
  className = "",
}: EventOwnerToolbarProps) {
  const t = useTranslations("eventDialog");
  const [open, setOpen] = useState<OpenDialog>(null);
  const close = () => setOpen(null);
  // The style just saved in "Schriften & Farben" until the page refresh brings
  // them back as the style prop (a new object) - so reopening the dialog
  // right after closing it does not start from the old style.
  const [draftStyle, setDraftStyle] = useState<EventStyle | null>(null);
  const [seenStyle, setSeenStyle] = useState(style);
  if (seenStyle !== style) {
    setSeenStyle(style);
    setDraftStyle(null);
  }

  const buttons: { key: Exclude<OpenDialog, null>; label: string; icon: React.ReactNode }[] = [
    { key: "designs", label: t("designs"), icon: <PaletteIcon /> },
    { key: "style", label: t("styleTitle"), icon: <TypeIcon /> },
    { key: "settings", label: t("eventEinstellungen"), icon: <GearIcon /> },
  ];

  return (
    <>
      <div className={`flex flex-col gap-2 ${className}`}>
        {buttons.map((button) => (
          <button
            key={button.key}
            type="button"
            // A solid fill: the icons sit on the header graphics.
            className={`${EDIT_ICON_BUTTON_CLASS} bg-surface`}
            aria-label={button.label}
            title={button.label}
            onClick={() => setOpen(button.key)}
          >
            {button.icon}
          </button>
        ))}
      </div>
      {open === "designs" ? (
        <DesignDialog
          eventId={eventId}
          theme={theme}
          unlockedThemes={unlockedThemes}
          badgeHidden={badgeHidden}
          unlock={unlock}
          onCloseAction={close}
        />
      ) : open === "style" ? (
        <StyleDialog
          eventId={eventId}
          plan={plan}
          style={draftStyle ?? style}
          unlock={unlock}
          onSavedAction={setDraftStyle}
          onCloseAction={close}
        />
      ) : open === "settings" ? (
        <EventDialog
          mode="settings"
          event={{ id: eventId, theme, accessPassword, maxGuests, guestCheckboxes, language, badgeHidden }}
          unlockedThemes={unlockedThemes}
          unlock={unlock}
          onCloseAction={close}
        />
      ) : null}
    </>
  );
}
