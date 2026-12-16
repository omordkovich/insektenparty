"use client";

import { useSyncExternalStore } from "react";

// Whether an "sms:" link opens a messages app here: phones and tablets
// (touch as the main input) and Macs (Messages). Windows and Linux
// desktops usually have no handler - the link would do nothing - so the
// SMS button is left out there; their share dialog still lists SMS.

const QUERY = "(pointer: coarse)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function canSendSms(): boolean {
  return window.matchMedia(QUERY).matches || /Macintosh/.test(navigator.userAgent);
}

export function useCanSendSms(): boolean {
  return useSyncExternalStore(subscribe, canSendSms, () => false);
}
