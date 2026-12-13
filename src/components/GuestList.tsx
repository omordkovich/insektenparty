import type { GuestDto } from "@/lib/types";
import { useTranslations } from "next-intl";
import { Button } from "./Button";
import { GastzillaSpinner } from "./GastzillaSpinner";
import { GuestItem } from "./GuestItem";

type GuestListProps = {
  guests: GuestDto[];
  loading: boolean;
  error: string | null;
  onAdd: () => void;
  onEdit: (guest: GuestDto) => void;
  onDelete: (guest: GuestDto) => void;
  onShowBringing: (guest: GuestDto) => void;
  onShowAdditionalGuests: (guest: GuestDto) => void;
  onShowMessage: (guest: GuestDto) => void;
  onShowTime: (guest: GuestDto) => void;
  onShowDeclined: (guest: GuestDto) => void;
  /** "Noch 4 von 12 Plätzen frei" / "Ausgebucht"; null without a limit. */
  capacityText?: string | null;
  actionsDisabled?: boolean;
  /** The event is over: nobody can add, change or delete entries. */
  readOnly?: boolean;
  /** The event has "Checkboxen für Gäste": every entry has information to show. */
  hasCheckboxes?: boolean;
};

export function GuestList({
  guests,
  loading,
  error,
  onAdd,
  onEdit,
  onDelete,
  onShowBringing,
  onShowAdditionalGuests,
  onShowMessage,
  onShowTime,
  onShowDeclined,
  capacityText = null,
  actionsDisabled = false,
  readOnly = false,
  hasCheckboxes = false,
}: GuestListProps) {
  const t = useTranslations("guest");
  return (
    <section className="page-shell py-6" aria-labelledby="guest-heading">
      <div className="rounded-[2rem] border border-leaf/20 bg-[var(--surface)] p-5 shadow-(--shadow) sm:p-8">
        <h2
          id="guest-heading"
          className="text-center font-display text-3xl text-leaf-dark sm:text-4xl"
        >
          {t("werKommtZumEvent")}
        </h2>
        {capacityText ? (
          <p className="mt-2 text-center text-sm font-semibold text-muted" role="status">
            {capacityText}
          </p>
        ) : null}

        {loading ? (
          <div className="mt-8 flex flex-col items-center gap-3 text-center text-muted" role="status">
            <GastzillaSpinner size={56} />
            <p>{t("gastelisteWirdGeladen")}</p>
          </div>
        ) : null}

        {!loading && error ? (
          <p className="mt-8 text-center text-danger" role="alert">
            {error}
          </p>
        ) : null}

        {!loading && !error && guests.length === 0 ? (
          <div className="mt-8 text-center">
            <p className="text-lg text-muted">
              {readOnly ? t("nobodySignedUp") : t("nobodySignedUpYet")}
            </p>
            {readOnly ? null : (
              <>
                <p className="mt-1 text-xl font-bold text-leaf-dark">{t("seiDerErste")}</p>
                <Button variant="primary" size="lg" onClick={onAdd} className="mt-6">
                  {t("gastHinzufugen")}
                </Button>
              </>
            )}
          </div>
        ) : null}

        {!loading && !error && guests.length > 0 ? (
          <>
            <div className="mt-8">
              <table className="w-full border-collapse text-left">
                <thead className="hidden sm:table-header-group">
                  <tr className="border-b border-leaf/20 text-sm font-bold text-leaf-dark">
                    <th className="px-2 py-2 font-bold">{t("name")}</th>
                    <th className="px-2 py-2" aria-hidden="true" />
                    <th className="px-2 py-2 font-bold">{t("arrivalTime")}</th>
                    <th className="px-2 py-2 font-bold">{t("bleibtBis")}</th>
                    <th className="px-2 py-2 font-bold">{t("ichBringeWasMit")}</th>
                    <th className="px-2 py-2 font-bold">{t("information")}</th>
                    <th className="px-2 py-2" aria-hidden="true" />
                  </tr>
                </thead>
                <tbody className="block space-y-3 sm:table-row-group sm:space-y-0">
                  {guests.map((guest) => (
                    <GuestItem
                      key={guest.id}
                      guest={guest}
                      onEdit={onEdit}
                      onDelete={onDelete}
                      onShowBringing={onShowBringing}
                      onShowAdditionalGuests={onShowAdditionalGuests}
                      onShowMessage={onShowMessage}
                      onShowTime={onShowTime}
                      onShowDeclined={onShowDeclined}
                      disabled={actionsDisabled}
                      readOnly={readOnly}
                      hasCheckboxes={hasCheckboxes}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            {readOnly ? null : (
              <div className="mt-6 flex justify-center">
                <Button variant="secondary" size="lg" onClick={onAdd} disabled={actionsDisabled}>
                  {t("gastHinzufugen")}
                </Button>
              </div>
            )}
          </>
        ) : null}
      </div>
    </section>
  );
}
