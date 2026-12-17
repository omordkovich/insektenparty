"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { Locale } from "@/i18n/config";
import type { EventPlan } from "@/lib/event-plan";
import type { EventStyle } from "@/lib/event-style";
import type { GuestCheckbox } from "@/lib/guest-checkboxes";
import { ownerToolbarButtons } from "@/lib/owner-toolbar";
import type { UnlockContext } from "@/lib/products";
import type { ThemeKey } from "@/lib/theme-presets";
import { DesignDialog } from "./DesignDialog";
import { GearIcon, ImageUploadIcon, PaletteIcon, TrashIcon, TypeIcon } from "./EditIcons";
import { EventDialog } from "./EventDialog";
import { EDIT_ICON_BUTTON_CLASS } from "./InlineEditShell";
import { LogoDialog } from "./LogoDialog";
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
  /** The host's own logo (paid events only), null = the design's logo. */
  logoUrl: string | null;
  /** Uploading an own logo is open here (real payments or not production). */
  logoUploadAllowed: boolean;
  /** The event is over: only "Logo löschen" remains (when there is a logo). */
  readOnly?: boolean;
  className?: string;
};

type OpenDialog = "logo" | "designs" | "style" | "settings" | null;

// Owner only, next to the event logo: stacked icons - "Eigenes Logo" (or
// "Logo löschen" once there is one), "Designs", "Schriften & Farben" and
// "Einstellungen" - each with its own dialog.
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
  logoUrl,
  logoUploadAllowed,
  readOnly = false,
  className = "",
}: EventOwnerToolbarProps) {
  const t = useTranslations("eventDialog");
  const tLogo = useTranslations("logoDialog");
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

  const all: Record<Exclude<OpenDialog, null>, { label: string; icon: React.ReactNode }> = {
    logo:
      logoUrl !== null
        ? { label: tLogo("deleteLogo"), icon: <TrashIcon /> }
        : { label: tLogo("ownLogo"), icon: <ImageUploadIcon /> },
    designs: { label: t("designs"), icon: <PaletteIcon /> },
    style: { label: t("styleTitle"), icon: <TypeIcon /> },
    settings: { label: t("eventEinstellungen"), icon: <GearIcon /> },
  };
  const buttons = ownerToolbarButtons({ logoUrl, logoUploadAllowed, readOnly }).map((key) => ({ key, ...all[key] }));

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
      {open === "logo" ? (
        <LogoDialog eventId={eventId} plan={plan} logoUrl={logoUrl} unlock={unlock} onCloseAction={close} />
      ) : open === "designs" ? (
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
