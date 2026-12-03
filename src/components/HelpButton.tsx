"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "@/i18n/navigation";
import { HELP_PATH } from "@/lib/site";
import { useLoggedIn } from "./useLoggedIn";

// Loaded on the first click only, so the chat never weighs on page loads.
const HelpChat = dynamic(() => import("./HelpChat").then((module) => module.HelpChat), { ssr: false });

// Floating help button for signed-in users on every website page. Lives in
// the [locale] layout, so event pages (own root layout) never get it. Hidden
// on the help page, which shows the chat itself.
export function HelpButton() {
  const t = useTranslations("help");
  const loggedIn = useLoggedIn();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const wasOpen = useRef(false);

  // Back to the button after closing - in an effect, because on phones the
  // button is hidden while the panel is open and can only take focus again
  // once it is rendered.
  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      return;
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      buttonRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  function close() {
    setOpen(false);
  }

  if (loggedIn !== true || pathname === HELP_PATH) return null;

  return (
    <>
      {open ? (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={t("title")}
          tabIndex={-1}
          className="fixed inset-2 z-40 flex flex-col rounded-3xl border border-leaf/20 bg-surface p-4 shadow-(--shadow) outline-none sm:inset-auto sm:right-4 sm:bottom-20 sm:h-[min(560px,calc(100dvh-7rem))] sm:w-[380px]"
        >
          <HelpChat variant="panel" onClose={close} />
        </div>
      ) : null}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-label={open ? t("close") : t("open")}
        className={`fixed right-4 bottom-4 z-40 h-14 w-14 items-center justify-center rounded-full bg-button-primary text-2xl font-bold text-button-primary-text shadow-(--shadow) transition-[filter] hover:brightness-90 ${open ? "hidden sm:flex" : "flex"}`}
      >
        {open ? <span aria-hidden="true">×</span> : <ChatBubbleIcon />}
      </button>
    </>
  );
}

// Speech bubble with three dots - reads as "chat" at a glance.
function ChatBubbleIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="10.5" r="1.25" fill="currentColor" />
      <circle cx="12" cy="10.5" r="1.25" fill="currentColor" />
      <circle cx="16" cy="10.5" r="1.25" fill="currentColor" />
    </svg>
  );
}
