"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import {
  GUEST_CHECKBOX_LABEL_MAX_LENGTH,
  MAX_GUEST_CHECKBOXES,
  type GuestCheckbox,
} from "@/lib/guest-checkboxes";

type GuestCheckboxFieldsProps = {
  value: GuestCheckbox[];
  onChange: (next: GuestCheckbox[]) => void;
  disabled?: boolean;
};

// "Checkboxen für Gäste" in the event dialog (create and settings): up to 5
// named checkboxes guests tick in the guest form. Each keeps its id, so
// renaming one keeps the guests' ticks.
export function GuestCheckboxFields({ value, onChange, disabled = false }: GuestCheckboxFieldsProps) {
  const t = useTranslations("eventDialog");
  const titleId = useId();

  function rename(id: string, label: string) {
    onChange(value.map((box) => (box.id === id ? { ...box, label } : box)));
  }

  return (
    <div className="mt-5" role="group" aria-labelledby={titleId}>
      <p id={titleId} className="text-sm font-semibold text-leaf-dark">
        {t("guestCheckboxesTitle")}
      </p>
      {value.length > 0 ? (
        <ul className="mt-2 space-y-2">
          {value.map((box, index) => (
            <li key={box.id} className="flex items-center gap-2">
              <input
                type="text"
                value={box.label}
                maxLength={GUEST_CHECKBOX_LABEL_MAX_LENGTH}
                placeholder={t("guestCheckboxPlaceholder")}
                aria-label={t("guestCheckboxLabel", { number: index + 1 })}
                disabled={disabled}
                onChange={(event) => rename(box.id, event.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-leaf/25 bg-surface px-3 py-2 text-sm"
              />
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(value.filter((other) => other.id !== box.id))}
                aria-label={t("guestCheckboxRemove", { label: box.label.trim() || String(index + 1) })}
                title={t("guestCheckboxRemove", { label: box.label.trim() || String(index + 1) })}
                className="shrink-0 rounded-full p-2 text-danger transition hover:bg-danger/10 disabled:opacity-50"
              >
                <TrashIcon />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {value.length < MAX_GUEST_CHECKBOXES ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange([...value, { id: crypto.randomUUID(), label: "" }])}
          className="mt-2 text-sm font-semibold text-leaf underline-offset-2 transition hover:text-leaf-dark hover:underline disabled:opacity-50"
        >
          {t("guestCheckboxAdd")}
        </button>
      ) : null}
      <p className="mt-1 text-xs text-muted">{t("guestCheckboxesHint", { max: MAX_GUEST_CHECKBOXES })}</p>
    </div>
  );
}

function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 7h14M10 11v6M14 11v6M9 7V5h6v2M7 7l1 12h8l1-12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
