"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import type { EventPlan } from "@/lib/event-plan";
import { EVENT_FONT_VARIABLES } from "@/lib/event-fonts";
import {
  DESIGN_SIZE,
  FONT_KEYS,
  fontCssVar,
  rowFaces,
  isReadableAccent,
  isReadableText,
  SIZE_OPTIONS,
  sizeScale,
  type EventStyle,
  type FontKey,
  withSupportedFaces,
} from "@/lib/event-style";
import { formatPrice, PRODUCTS, type UnlockContext } from "@/lib/products";
import { Button } from "./Button";
import { ColorWheel } from "./ColorWheel";
import { LockIcon } from "./EditIcons";
import { Modal } from "./Modal";
import { UnlockDialog } from "./UnlockDialog";

type StyleDialogProps = {
  eventId: string;
  plan: EventPlan;
  style: EventStyle;
  unlock: UnlockContext;
  /** The saved style, so the dialog opened again before the page refresh starts from it. */
  onSavedAction: (style: EventStyle) => void;
  onCloseAction: () => void;
};

// One row per part of the page: its font and size. "Überschrift" is the line
// above the title (always in capitals) plus date, time and place. Each row's
// name is its preview: font, color, bold and italic as chosen, and exactly
// the size it has on the invitation - the Hero's own size classes (title,
// greeting, line above the title), with --preview-scale in place of the
// page's --heading-scale / --body-scale / --details-scale. Keep in step
// with components/Hero.tsx.
const FONT_ROWS = [
  {
    row: "heading",
    label: "rowTitle",
    font: "headingFont",
    size: "headingSize",
    color: "accentColor",
    bold: "headingBold",
    italic: "headingItalic",
    previewClass:
      "font-display leading-none text-[calc(clamp(1.5rem,9vw,3rem)*var(--preview-scale))] sm:text-[calc(3.75rem*var(--preview-scale))] md:text-[calc(4.5rem*var(--preview-scale))]",
  },
  {
    row: "body",
    label: "rowText",
    font: "bodyFont",
    size: "bodySize",
    color: "textColor",
    bold: "bodyBold",
    italic: "bodyItalic",
    previewClass: "font-sans text-[calc(1.125rem*var(--preview-scale))] sm:text-[calc(1.25rem*var(--preview-scale))]",
  },
  {
    row: "details",
    label: "rowKicker",
    font: "detailsFont",
    size: "detailsSize",
    color: "detailsColor",
    bold: "detailsBold",
    italic: "detailsItalic",
    previewClass: "font-sans text-[calc(0.875rem*var(--preview-scale))] font-semibold uppercase tracking-[0.2em]",
  },
] as const;

// Where each color starts when the event has none of its own.
const COLOR_FALLBACK = { accentColor: "accent", detailsColor: "details", textColor: "text" } as const;

const COLOR_FIELDS = [
  { key: "accentColor", label: "accentColor" },
  { key: "detailsColor", label: "detailsColor" },
  { key: "textColor", label: "textColor" },
] as const;

type ColorField = (typeof COLOR_FIELDS)[number]["key"];

// The design's own colors (on [data-theme-root], above the page's own
// overrides) as #rrggbb - for the wheels' start and the readability check.
type ThemeColors = { accent: string; details: string; text: string; bgMid: string; surface: string };

function toHex(cssColor: string): string {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return "#000000";
  context.fillStyle = "#000000";
  context.fillStyle = cssColor.trim() || "#000000";
  const normalized = context.fillStyle;
  if (normalized.startsWith("#")) return normalized;
  // rgba(r, g, b, a): the color without its transparency.
  const [r, g, b] = normalized.match(/\d+(\.\d+)?/g)?.map(Number) ?? [0, 0, 0];
  return `#${[r, g, b].map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
}

function readThemeColors(): ThemeColors {
  const root = document.querySelector("[data-theme-root]") ?? document.documentElement;
  const css = getComputedStyle(root);
  return {
    accent: toHex(css.getPropertyValue("--leaf-dark")),
    // The line above the title (Hero, text-honey-dark).
    details: toHex(css.getPropertyValue("--honey-dark")),
    text: toHex(css.getPropertyValue("--ink")),
    bgMid: toHex(css.getPropertyValue("--bg-mid")),
    surface: toHex(css.getPropertyValue("--surface-solid")),
  };
}

// Owner toolbar "Schriften & Farben" (paid events): fonts and sizes for title,
// text and the line above the title (with date, time, place), and three
// colors with their wheels always open. Nothing reaches the page before
// "Bestätigen" at the bottom saves it all at once; "Abbrechen" drops it.
// A free event sees the controls locked, with "Event freischalten" above them.
export function StyleDialog({ eventId, plan, style, unlock, onSavedAction, onCloseAction }: StyleDialogProps) {
  const t = useTranslations("eventDialog");
  const locale = useLocale();
  const router = useRouter();
  const titleId = useId();
  const locked = plan !== "paid";
  const [draft, setDraft] = useState<EventStyle>(style);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unlockOpen, setUnlockOpen] = useState(false);
  // A reset moves the wheels' points back: they start over from the value.
  const [resets, setResets] = useState(0);
  // Only ever rendered after a click, so the document is there.
  const [themeColors] = useState<ThemeColors | null>(() =>
    typeof document === "undefined" ? null : readThemeColors(),
  );

  function setField<K extends keyof EventStyle>(key: K, value: EventStyle[K] | undefined) {
    setDraft((current) => {
      const next = { ...current };
      if (value === undefined) delete next[key];
      else next[key] = value;
      // A new font may lack the bold or italic face that was ticked.
      return withSupportedFaces(next);
    });
  }

  function resetColor(key: ColorField) {
    setField(key, undefined);
    setResets((count) => count + 1);
  }

  function resetAll() {
    setDraft({});
    setResets((count) => count + 1);
  }

  async function confirm() {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/events/${eventId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ style: draft }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string; style?: unknown } | null;
      // The saved event comes back with its style - if not, it was not stored.
      if (!response.ok || !payload || typeof payload.style !== "object") {
        setError(payload?.error ?? t("styleSaveFailed"));
        setSaving(false);
        return;
      }
      onSavedAction(draft);
      router.refresh();
      onCloseAction();
    } catch {
      setError(t("styleSaveFailed"));
      setSaving(false);
    }
  }

  const selectClass = "w-full rounded-xl border border-leaf/25 bg-field px-3 py-2 text-strong";

  const colorField = ({ key, label }: (typeof COLOR_FIELDS)[number]) => {
    const fallback = themeColors?.[COLOR_FALLBACK[key]];
    const color = draft[key] ?? fallback ?? "#000000";
    const readable =
      !draft[key] || !themeColors
        ? true
        : key === "accentColor"
          ? isReadableAccent(color, themeColors.bgMid, themeColors.surface)
          : isReadableText(color, themeColors.surface);
    return (
      <div key={key} className="flex flex-col items-center gap-2">
        <div className="flex w-44 items-center justify-between gap-2">
          <span className="text-sm font-semibold text-leaf-dark">{t(label)}</span>
          <span
            className="h-6 w-10 shrink-0 rounded-lg border border-leaf/30 shadow-inner"
            style={{ background: color }}
            aria-hidden="true"
          />
        </div>
        <ColorWheel
          key={`${key}-${resets}`}
          value={color}
          label={t(label)}
          onChangeAction={(hex) => setField(key, hex)}
        />
        <div className="flex min-h-10 flex-col items-center">
          {draft[key] ? (
            <button
              type="button"
              onClick={() => resetColor(key)}
              className="text-sm text-leaf-dark underline underline-offset-2"
            >
              {t("resetColor")}
            </button>
          ) : null}
          {readable ? null : (
            <p role="status" className="text-center text-sm text-danger">
              {t("hardToRead")}
            </p>
          )}
        </div>
      </div>
    );
  };

  return (
    <Modal titleId={titleId} onCloseAction={onCloseAction} size="wide">
      {/* The font variables, so the dropdowns and labels can use every font. */}
      <div className={EVENT_FONT_VARIABLES}>
        <h2 id={titleId} className="pr-8 font-display text-2xl text-leaf-dark">
          {t("styleTitle")}
        </h2>

        {locked ? (
          <div className="mt-4 rounded-2xl border border-leaf/25 bg-leaf/5 p-4">
            <p className="flex items-center gap-2 text-sm text-ink">
              <LockIcon />
              {t("styleUpsell")}
            </p>
            <Button variant="primary" className="mt-3" onClick={() => setUnlockOpen(true)}>
              {t("eventFreischalten")} ({formatPrice(PRODUCTS.paid_event.priceCents, locale)})
            </Button>
          </div>
        ) : null}

        <fieldset disabled={locked || saving} className={locked ? "opacity-60" : undefined}>
          <h3 className="mt-6 text-base font-semibold text-leaf-dark">{t("fontsHeading")}</h3>
          {/* Each row: its preview at full width, its controls below. */}
          <div className="mt-2 grid grid-cols-[1fr_7rem] items-center gap-x-3 gap-y-2 sm:grid-cols-[1fr_9rem_auto]">
            {FONT_ROWS.map((row, index) => {
              const font = draft[row.font];
              // Like the page: without its own font, the line above the title
              // takes the body font.
              const shownFont = row.row === "details" ? (font ?? draft.bodyFont) : font;
              const name = t(row.label);
              const faces = rowFaces(draft, row.row);
              return (
                <div key={row.font} className="contents">
                  {/* The preview: the row's name as it looks on the invitation. */}
                  <span
                    className={`col-span-full truncate pb-[0.1em] ${index > 0 ? "mt-4" : ""} ${row.row === "heading" ? "" : "leading-tight"} ${row.previewClass}`}
                    style={{
                      ["--preview-scale" as string]: String(sizeScale(row.row, draft[row.size])),
                      fontFamily: shownFont ? `var(${fontCssVar(shownFont)})` : undefined,
                      color: draft[row.color] ?? themeColors?.[COLOR_FALLBACK[row.color]],
                      fontWeight: draft[row.bold] ? 700 : undefined,
                      fontStyle: draft[row.italic] ? "italic" : undefined,
                      fontSynthesis: "none",
                    }}
                  >
                    {name}
                  </span>
                  <select
                    aria-label={t("fontOf", { name })}
                    value={font ?? ""}
                    onChange={(event) =>
                      setField(row.font, (event.target.value || undefined) as FontKey | undefined)
                    }
                    className={selectClass}
                  >
                    <option value="">{t("designDefault")}</option>
                    {FONT_KEYS.map((key) => (
                      <option key={key} value={key} style={{ fontFamily: `var(${fontCssVar(key)})` }}>
                        {t(`fontNames.${key}`)}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={t("sizeOf", { name })}
                    value={draft[row.size] ?? DESIGN_SIZE[row.row]}
                    onChange={(event) => {
                      const px = Number(event.target.value);
                      setField(row.size, px === DESIGN_SIZE[row.row] ? undefined : px);
                    }}
                    className={selectClass}
                  >
                    {SIZE_OPTIONS[row.row].map((px) => (
                      <option key={px} value={px}>
                        {t("sizePx", { px })}
                      </option>
                    ))}
                  </select>
                  {/* Greyed out where the font has no such face. */}
                  <div className="col-span-2 flex gap-4 sm:col-span-1 sm:gap-3">
                    {(["bold", "italic"] as const).map((face) => {
                      const key = row[face];
                      const available = faces[face];
                      return (
                        <label
                          key={face}
                          className={`inline-flex items-center gap-1.5 text-sm text-ink ${available ? "cursor-pointer" : "opacity-40"}`}
                        >
                          <input
                            type="checkbox"
                            aria-label={t(face === "bold" ? "boldOf" : "italicOf", { name })}
                            checked={draft[key] === true}
                            disabled={!available}
                            onChange={(event) => setField(key, event.target.checked || undefined)}
                            className="h-4 w-4 accent-[var(--leaf-dark)]"
                          />
                          <span className={face === "bold" ? "font-bold" : "italic"}>{t(face)}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <h3 className="mt-6 text-base font-semibold text-leaf-dark">{t("colorsHeading")}</h3>
          {themeColors ? (
            <div className="mt-3 grid justify-items-center gap-6 sm:grid-cols-3">
              {COLOR_FIELDS.map(colorField)}
            </div>
          ) : null}
        </fieldset>

        {error ? (
          <p className="mt-4 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-leaf/15 pt-4">
          {!locked && Object.keys(draft).length > 0 ? (
            <button
              type="button"
              onClick={resetAll}
              disabled={saving}
              className="text-sm text-leaf-dark underline underline-offset-2"
            >
              {t("resetAll")}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onCloseAction} disabled={saving}>
              {t("abbrechen")}
            </Button>
            {locked ? null : (
              <Button variant="primary" onClick={() => void confirm()} disabled={saving}>
                {saving ? t("saving") : t("confirm")}
              </Button>
            )}
          </div>
        </div>
      </div>

      {unlockOpen ? (
        <UnlockDialog
          kind="event"
          eventId={eventId}
          eventCredits={unlock.eventCredits}
          paymentMode={unlock.paymentMode}
          onCloseAction={() => setUnlockOpen(false)}
          // The page refresh (done by the dialog) brings the paid plan.
          onUnlockedAction={() => {}}
        />
      ) : null}
    </Modal>
  );
}
