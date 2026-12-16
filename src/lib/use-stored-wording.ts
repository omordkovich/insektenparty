"use client";

import { useSyncExternalStore } from "react";
import {
  type InvitationWording,
  parseStoredWording,
  WORDING_MAX_LENGTH,
  type WordingKey,
} from "@/lib/invitation-text";

// The owner's own wording of an invitation text or card, saved in this
// browser only (localStorage, per event and kind).

const WORDING_CHANGED_EVENT = "gastzilla:invitation-wording";

// Used when localStorage is blocked: edits then still work for this visit.
const memoryFallback = new Map<string, string>();

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memoryFallback.get(key) ?? null;
  }
}

function writeStored(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    if (value === null) memoryFallback.delete(key);
    else memoryFallback.set(key, value);
  }
  window.dispatchEvent(new Event(WORDING_CHANGED_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(WORDING_CHANGED_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(WORDING_CHANGED_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useStoredWording(
  storageKey: string,
  defaults: InvitationWording,
  maxLength: Record<WordingKey, number> = WORDING_MAX_LENGTH,
): { wording: InvitationWording; update: (next: InvitationWording) => void; reset: () => void } {
  const stored = useSyncExternalStore(
    subscribe,
    () => readStored(storageKey),
    () => null,
  );
  return {
    wording: parseStoredWording(stored, defaults, maxLength),
    update: (next) => writeStored(storageKey, JSON.stringify(next)),
    reset: () => writeStored(storageKey, null),
  };
}
