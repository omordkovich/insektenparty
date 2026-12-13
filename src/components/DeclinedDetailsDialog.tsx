import { useId } from "react";
import { useTranslations } from "next-intl";
import type { GuestCheckbox } from "@/lib/guest-checkboxes";
import type { GuestDto } from "@/lib/types";
import { GuestCheckboxSummary } from "./GuestCheckboxSummary";
import { Modal } from "./Modal";

type DeclinedDetailsDialogProps = {
  guest: GuestDto;
  /** The event's "Checkboxen für Gäste", shown with this guest's ticks. */
  guestCheckboxes?: GuestCheckbox[];
  /** Owner only: tick the checkboxes straight here (see GuestCheckboxSummary). */
  onSaveCheckedBoxes?: (checked: string[]) => Promise<string | null>;
  onCloseAction: () => void;
};

// Opened from "Abgesagt" in the guest list. A declined guest has no
// separate information button, so their message (if any) and the guest
// checkboxes are shown here.
export function DeclinedDetailsDialog({
  guest,
  guestCheckboxes = [],
  onSaveCheckedBoxes,
  onCloseAction,
}: DeclinedDetailsDialogProps) {
  const t = useTranslations("guest");
  const titleId = useId();

  return (
    <Modal titleId={titleId} onCloseAction={onCloseAction}>
      <h2 id={titleId} className="pr-8 font-display text-2xl text-leaf-dark">
        {t("declinedTitle", { name: guest.name })}
      </h2>

      {guest.hasMessage && guest.message ? (
        <>
          <p className="mt-4 text-sm font-bold text-leaf-dark">{t("nachricht2")}</p>
          <p className="mt-1 whitespace-pre-wrap">{guest.message}</p>
        </>
      ) : null}

      <GuestCheckboxSummary boxes={guestCheckboxes} checked={guest.checkedBoxes} onSave={onSaveCheckedBoxes} />
    </Modal>
  );
}
