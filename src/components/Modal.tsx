"use client";

import { useTranslations } from "next-intl";
import type { ReactNode, RefObject } from "react";
import { createPortal } from "react-dom";
import { useEscapesEventStyle } from "./EventStyleScope";
import { themePortalTarget } from "./themePortalTarget";
import { useModalBehavior } from "./useModalBehavior";

type ModalProps = {
  titleId: string;
  descriptionId?: string;
  onCloseAction: () => void;
  closeDisabled?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
  showCloseButton?: boolean;
  /** The default centers the dialog vertically. "bottom" pins it to the
   *  bottom edge on every screen size (the cookie banner); "sheet" pins it
   *  to the bottom on small screens and centers it from sm upwards (the
   *  cookie settings). */
  placement?: "default" | "bottom" | "sheet";
  /** "wide" grows the dialog on large screens (the event dialog: three
   *  design cards side by side). */
  size?: "default" | "wide";
  children: ReactNode;
};

export function Modal({
  titleId,
  descriptionId,
  onCloseAction,
  closeDisabled = false,
  initialFocusRef,
  showCloseButton = true,
  placement = "default",
  size = "default",
  children,
}: ModalProps) {
  const tCommon = useTranslations("common");
  const internalCloseRef = useModalBehavior({ onCloseAction, closeDisabled, initialFocusRef });
  // On an event page with "Schriften & Farben" the dialog leaves the styled
  // page: it keeps the design's own fonts, sizes and colors.
  const escapesEventStyle = useEscapesEventStyle();
  const alignClass =
    placement === "bottom"
      ? "items-end"
      : placement === "sheet"
        ? "items-end sm:items-center"
        : "items-center";
  const widthClass =
    placement === "bottom" ? "max-w-xl" : size === "wide" ? "max-w-md sm:max-w-2xl lg:max-w-4xl" : "max-w-md";

  const dialog = (
    <div className={`fixed inset-0 z-50 flex justify-center p-3 sm:p-6 ${alignClass}`}>
      <button
        type="button"
        className="absolute inset-0 bg-black/55"
        aria-label={tCommon("closeDialog")}
        onClick={() => !closeDisabled && onCloseAction()}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className={`relative z-10 flex max-h-[95dvh] w-full flex-col overflow-hidden ${widthClass} rounded-3xl bg-surface p-2 shadow-(--shadow)`}
      >
        {/* The frame (p-2) keeps the scrollbar off the rounded edge; the
            content scrolls inside it. */}
        <div className="relative min-h-0 overflow-y-auto p-3 sm:p-5">
          {showCloseButton ? (
            <button
              ref={internalCloseRef}
              type="button"
              onClick={onCloseAction}
              disabled={closeDisabled}
              aria-label={tCommon("close")}
              className="absolute top-2 right-2 inline-flex h-8 w-8 items-center justify-center rounded-full text-leaf-dark transition hover:bg-leaf/10 disabled:opacity-50"
            >
              <CloseIcon />
            </button>
          ) : null}
          {children}
        </div>
      </div>
    </div>
  );

  return escapesEventStyle ? createPortal(dialog, themePortalTarget()) : dialog;
}

export function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 6l12 12M18 6L6 18"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
