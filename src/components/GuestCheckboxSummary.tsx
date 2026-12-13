import { useTranslations } from "next-intl";
import type { GuestCheckbox } from "@/lib/guest-checkboxes";

type GuestCheckboxSummaryProps = {
  boxes: GuestCheckbox[];
  /** Ids the guest ticked; ids of removed checkboxes are simply not shown. */
  checked: string[];
};

// The event's "Checkboxen für Gäste" with this guest's ticks, in the info
// and "Abgesagt" dialogs of the guest list.
export function GuestCheckboxSummary({ boxes, checked }: GuestCheckboxSummaryProps) {
  const t = useTranslations("guest");
  if (boxes.length === 0) return null;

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
