import { useState } from "react";
import { useTranslations } from "next-intl";
import type { GuestCheckbox } from "@/lib/guest-checkboxes";

type GuestCheckboxSummaryProps = {
  boxes: GuestCheckbox[];
  /** Ids the guest ticked; ids of removed checkboxes are simply not shown. */
  checked: string[];
  /** Owner only: tick straight in the dialog. Saves the new list and
   *  resolves to an error text, or null when it was saved. */
  onSave?: (checked: string[]) => Promise<string | null>;
};

// The event's "Checkboxen für Gäste" with this guest's ticks, in the info
// and "Abgesagt" dialogs of the guest list. Guests only read them here
// (they change their ticks in the edit form); the owner can tick directly.
export function GuestCheckboxSummary({ boxes, checked, onSave }: GuestCheckboxSummaryProps) {
  if (boxes.length === 0) return null;
  return onSave ? (
    <EditableCheckboxes boxes={boxes} checked={checked} onSave={onSave} />
  ) : (
    <ReadOnlyCheckboxes boxes={boxes} checked={checked} />
  );
}

function ReadOnlyCheckboxes({ boxes, checked }: { boxes: GuestCheckbox[]; checked: string[] }) {
  const t = useTranslations("guest");
  return (
    <ul className="mt-4 space-y-2">
      {boxes.map((box) => {
        const isChecked = checked.includes(box.id);
        return (
          <li key={box.id} className="flex items-center gap-2">
            <span className={isChecked ? "text-leaf" : "text-muted"}>
              <CheckboxIcon checked={isChecked} />
            </span>
            <span className={isChecked ? "font-semibold text-ink" : "text-muted"}>{box.label}</span>
            <span className="sr-only">: {isChecked ? t("checkboxYes") : t("checkboxNo")}</span>
          </li>
        );
      })}
    </ul>
  );
}

function EditableCheckboxes({
  boxes,
  checked,
  onSave,
}: {
  boxes: GuestCheckbox[];
  checked: string[];
  onSave: (checked: string[]) => Promise<string | null>;
}) {
  const [current, setCurrent] = useState(checked);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Shown at once, saved in the background; a failed save puts the tick back.
  async function toggle(id: string) {
    if (saving) return;
    const previous = current;
    const next = current.includes(id) ? current.filter((value) => value !== id) : [...current, id];
    setCurrent(next);
    setSaving(true);
    setError(null);
    const failure = await onSave(next);
    if (failure !== null) {
      setCurrent(previous);
      setError(failure);
    }
    setSaving(false);
  }

  return (
    <>
      <ul className="mt-4 space-y-2" aria-busy={saving}>
        {boxes.map((box) => {
          const isChecked = current.includes(box.id);
          return (
            <li key={box.id}>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={isChecked}
                  disabled={saving}
                  onChange={() => void toggle(box.id)}
                  className="h-5 w-5 rounded border-leaf/40"
                />
                <span className={isChecked ? "font-semibold text-ink" : "text-muted"}>{box.label}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {error ? (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}

function CheckboxIcon({ checked }: { checked: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="block">
      <rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="2" />
      {checked ? (
        <path d="M8 12.5l2.5 2.5L16 9.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      ) : null}
    </svg>
  );
}
