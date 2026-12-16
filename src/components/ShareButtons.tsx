"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { buildShareText } from "@/lib/share";
import { Button, type ButtonSize } from "./Button";
import { ShareDialog } from "./ShareDialog";

type ShareProps = {
  url: string;
  title: string;
  /** Extra classes for the icon button - pass the same background the
   *  neighbouring edit button uses (bg-surface on event pages, bg-field in
   *  the event list), so all icon buttons in a row look identical. */
  className?: string;
  size?: ButtonSize;
};

// The share button (event page footer); children are extra icon buttons
// appended to the same row (the QR code, the owner's invitation text).
// No separate "copy link": the share sheet and our ShareDialog both copy.
export function ShareButtons({ children, ...props }: ShareProps & { children?: ReactNode }) {
  return (
    <div className="flex gap-2">
      <ShareButton {...props} size="iconSm" />
      {children}
    </div>
  );
}

export function ShareButton({ url, title, className = "", size = "icon" }: ShareProps) {
  const t = useTranslations("event");
  const locale = useLocale();
  const [dialogOpen, setDialogOpen] = useState(false);

  async function handleShare() {
    // Native share sheet on phones and most desktop browsers - it lists
    // every installed app (WhatsApp, Signal, Instagram, ...). Browsers
    // without it get our own platform list instead.
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: buildShareText(title, locale), url });
        return;
      } catch (error) {
        // The visitor closed the share sheet - nothing to do.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    setDialogOpen(true);
  }

  return (
    <>
      <Button
        variant="outline"
        size={size}
        className={className}
        onClick={handleShare}
        aria-label={t("shareTitle", { title: title || t("event") })}
        title={t("teilen")}
      >
        <ShareIcon size={size === "iconSm" ? 24 : 18} />
      </Button>
      {dialogOpen ? (
        <ShareDialog url={url} title={title} onCloseAction={() => setDialogOpen(false)} />
      ) : null}
    </>
  );
}

// The footer's icons (share, QR code, password, invitation) share one
// grid: drawn across 3-21 of the 24-unit box, 2-unit strokes, round ends,
// 24 px in the footer's compact buttons.
export function ShareIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="18" cy="5.5" r="2.75" />
      <circle cx="6" cy="12" r="2.75" />
      <circle cx="18" cy="18.5" r="2.75" />
      <path d="M8.4 13.4l7.2 3.7M15.6 6.9l-7.2 3.7" />
    </svg>
  );
}
