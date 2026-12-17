"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import type { UnlockContext } from "@/lib/products";
import type { ThemeKey } from "@/lib/theme-presets";
import { DesignGrid } from "./DesignGrid";
import { Modal } from "./Modal";
import { UnlockDialog } from "./UnlockDialog";

type DesignDialogProps = {
  eventId: string;
  theme: ThemeKey;
  /** The designs this event may use (all of them for a paid event). */
  unlockedThemes: ThemeKey[];
  badgeHidden: boolean;
  unlock: UnlockContext;
  onCloseAction: () => void;
};

// Owner toolbar "Designs": a click on a design saves it right away (no
// "Bestätigen") and the page follows; the dialog stays open to try more.
// A locked design opens its "Design freischalten" dialog first.
export function DesignDialog({ eventId, theme, unlockedThemes, badgeHidden, unlock, onCloseAction }: DesignDialogProps) {
  const t = useTranslations("eventDialog");
  const router = useRouter();
  const titleId = useId();
  // The event's design when the dialog opened: stays selectable even when
  // locked (grandfathered), like on the server.
  const [originalTheme] = useState(theme);
  const [selected, setSelected] = useState(theme);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockedTheme, setLockedTheme] = useState<ThemeKey | null>(null);

  async function save(next: ThemeKey) {
    if (saving || next === selected) return;
    const previous = selected;
    setSelected(next);
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/events/${eventId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: next }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error ?? t("designSaveFailed"));
        setSelected(previous);
        return;
      }
      // Wrapper class, assets, badge color: all server-rendered.
      router.refresh();
    } catch {
      setError(t("designSaveFailed"));
      setSelected(previous);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal titleId={titleId} onCloseAction={onCloseAction} closeDisabled={saving} size="wide">
      <h2 id={titleId} className="pr-8 font-display text-2xl text-leaf-dark">
        {t("designs")}
      </h2>
      <p className="mt-1 text-sm text-muted">{t("designsHint")}</p>

      <DesignGrid
        selected={selected}
        unlockedThemes={unlockedThemes}
        originalTheme={originalTheme}
        disabled={saving}
        onPickAction={(key) => void save(key)}
        onLockedAction={setLockedTheme}
      />

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {lockedTheme ? (
        <UnlockDialog
          kind="theme"
          theme={lockedTheme}
          eventId={eventId}
          badgeHidden={badgeHidden}
          eventCredits={unlock.eventCredits}
          paymentMode={unlock.paymentMode}
          onCloseAction={() => setLockedTheme(null)}
          // Bought without leaving the page (credit or dummy purchase): the
          // design is now allowed - use it.
          onUnlockedAction={() => void save(lockedTheme)}
        />
      ) : null}
    </Modal>
  );
}
