import { useId, useRef, useState, type SubmitEvent } from "react";
import { useTranslations } from "next-intl";
import { seatsLeftError, seatsOf } from "@/lib/guest-capacity";
import type { GuestCheckbox } from "@/lib/guest-checkboxes";
import type { GuestDto } from "@/lib/types";
import {
  BRINGING_DESCRIPTION_MAX_LENGTH,
  MAX_ADDITIONAL_GUESTS,
  MESSAGE_MAX_LENGTH,
  NAME_MAX_LENGTH,
  validateGuestInput,
} from "@/lib/validation";
import { Button } from "./Button";
import { CharCounter } from "./CharCounter";
import { FormModal } from "./FormModal";
import { LegalLink } from "./LegalLink";
import { RecaptchaCheckbox } from "./RecaptchaCheckbox";
import { useErrorText } from "./useErrorText";

export type GuestModalMode = "create" | "edit";

type GuestModalProps = {
  mode: GuestModalMode;
  guest: GuestDto | null;
  apiBasePath: string;
  defaultArrivalTime?: string;
  isOwner?: boolean;
  /** Seat limit: max. people, seats taken (all entries) and this entry's own. */
  capacity?: { max: number; occupied: number; own: number } | null;
  /** The event's "Checkboxen für Gäste"; none = nothing extra in the form. */
  guestCheckboxes?: GuestCheckbox[];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
};

type FormState = {
  name: string;
  additionalGuests: string;
  additionalGuestNames: string[];
  arrivalTime: string;
  arrivalEndTime: string;
  /** "Weiß ich noch nicht": the arrival fields are greyed out and not saved. */
  arrivalUnknown: boolean;
  departureTime: string;
  departureEndTime: string;
  bringingSomething: boolean;
  bringingDescription: string;
  hasMessage: boolean;
  message: string;
  declined: boolean;
  /** Ids of the ticked guest checkboxes. */
  checkedBoxes: string[];
};

function getInitialForm(
  mode: GuestModalMode,
  guest: GuestDto | null,
  defaultArrivalTime: string,
): FormState {
  if (mode === "edit" && guest) {
    return {
      name: guest.name,
      additionalGuests: String(guest.additionalGuests),
      additionalGuestNames: guest.additionalGuestNames,
      // A declined guest has no arrival time; un-declining starts from the default.
      arrivalTime: guest.arrivalTime ?? defaultArrivalTime,
      arrivalEndTime: guest.arrivalEndTime ?? "",
      // An acceptance without a time was saved with "Weiß ich noch nicht".
      arrivalUnknown: !guest.declined && guest.arrivalTime === null,
      departureTime: guest.departureTime ?? "",
      departureEndTime: guest.departureEndTime ?? "",
      bringingSomething: guest.bringingSomething,
      bringingDescription: guest.bringingDescription ?? "",
      hasMessage: guest.hasMessage,
      message: guest.message ?? "",
      declined: guest.declined,
      checkedBoxes: guest.checkedBoxes,
    };
  }

  return {
    name: "",
    additionalGuests: "0",
    additionalGuestNames: [],
    arrivalTime: defaultArrivalTime,
    arrivalEndTime: "",
    arrivalUnknown: false,
    departureTime: "",
    departureEndTime: "",
    bringingSomething: false,
    bringingDescription: "",
    hasMessage: false,
    message: "",
    declined: false,
    checkedBoxes: [],
  };
}

// Resizes the names array to match the (clamped) parsed count from the
// "Zusätzliche Personen" field - done directly in that field's onChange
// rather than in an effect reacting to it, so this stays a single state
// update instead of a render-then-adjust cascade.
function resizeAdditionalGuestNames(
  rawCount: string,
  currentNames: string[],
): string[] {
  const parsed = Number(rawCount);
  const target = Number.isFinite(parsed)
    ? Math.min(MAX_ADDITIONAL_GUESTS, Math.max(0, Math.trunc(parsed)))
    : 0;

  const names = currentNames.slice(0, target);
  while (names.length < target) {
    names.push(`Gast_${names.length + 1}`);
  }
  return names;
}

function removeAdditionalGuestName(
  index: number,
  currentNames: string[],
): { additionalGuests: string; additionalGuestNames: string[] } {
  const names = currentNames.filter((_, i) => i !== index);
  return { additionalGuests: String(names.length), additionalGuestNames: names };
}

export function GuestModal({
  mode,
  guest,
  apiBasePath,
  defaultArrivalTime = "09:00",
  isOwner = false,
  capacity = null,
  guestCheckboxes = [],
  onClose,
  onSaved,
}: GuestModalProps) {
  const t = useTranslations("guestForm");
  const errorText = useErrorText();
  const titleId = useId();
  const nameId = useId();
  const additionalId = useId();
  const arrivalId = useId();
  const bringingId = useId();
  const bringingDescriptionId = useId();
  const messageCheckboxId = useId();
  const messageId = useId();
  const declinedId = useId();
  const nameInputRef = useRef<HTMLInputElement>(null);
  const initialForm = getInitialForm(mode, guest, defaultArrivalTime);
  // Seats this entry may take: what is free plus what it already holds.
  const freeSeats = capacity ? capacity.max - capacity.occupied + capacity.own : null;
  // Sold out: entries without a seat (new or a decline) can only decline or
  // leave a message - the owner too. Whoever already has seats keeps them.
  const soldOut = capacity !== null && capacity.own === 0 && freeSeats !== null && freeSeats <= 0;

  const [form, setForm] = useState<FormState>(
    soldOut ? { ...initialForm, declined: true } : initialForm,
  );
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null);
  const [recaptchaReset, setRecaptchaReset] = useState(0);

  function requestClose() {
    if (saving) return;
    onClose();
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setFieldError(null);
    setSubmitError(null);

    const parsedAdditional = Number(form.additionalGuests);
    const validation = validateGuestInput({
      name: form.name,
      additionalGuests: Number.isNaN(parsedAdditional)
        ? form.additionalGuests
        : parsedAdditional,
      additionalGuestNames: form.additionalGuestNames,
      arrivalTime: form.arrivalTime,
      arrivalEndTime: form.arrivalEndTime,
      arrivalUnknown: form.arrivalUnknown,
      departureTime: form.departureTime,
      departureEndTime: form.departureEndTime,
      bringingSomething: form.bringingSomething,
      bringingDescription: form.bringingDescription,
      hasMessage: form.hasMessage,
      message: form.message,
      declined: form.declined,
      // Only the event's current checkboxes (an old tick may linger).
      checkedBoxes: form.checkedBoxes.filter((id) => guestCheckboxes.some((box) => box.id === id)),
    });

    if (!validation.ok) {
      setFieldError(errorText(validation.error));
      return;
    }

    // Same rule as the server (lib/guest-capacity): more seats than before
    // need free ones.
    const seats = seatsOf(validation.data);
    if (capacity && freeSeats !== null && seats > capacity.own && seats > freeSeats) {
      setFieldError(errorText(seatsLeftError(freeSeats)));
      return;
    }

    if (!isOwner && !recaptchaToken) {
      setFieldError(t("bitteBestatigeDassDu"));
      return;
    }

    setSaving(true);
    try {
      const url =
        mode === "edit" && guest ? `${apiBasePath}/${guest.id}` : apiBasePath;
      const method = mode === "edit" ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...validation.data,
          recaptchaToken,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        setSubmitError(
          payload?.error ??
            t("derGastKonnteNicht"),
        );
        setRecaptchaReset((value) => value + 1);
        return;
      }

      await onSaved();
      onClose();
    } catch {
      setSubmitError(
        t("derGastKonnteNicht"),
      );
      setRecaptchaReset((value) => value + 1);
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormModal
      titleId={titleId}
      onSubmitAction={handleSubmit}
      onCloseAction={requestClose}
      closeDisabled={saving}
      initialFocusRef={nameInputRef}
      header={mode === "create" ? t("gastHinzufugen") : t("gastBearbeiten")}
      footer={
        <>
          <Button variant="outline" onClick={requestClose} disabled={saving}>
            {t("abbrechen")}
          </Button>
          <Button
            variant="primary"
            type="submit"
            disabled={saving || (!isOwner && !recaptchaToken)}
          >
            {saving ? t("saving") : t("confirm")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label htmlFor={nameId} className="mb-1 block text-sm font-bold">
            {t("name")}
          </label>
          <input
            ref={nameInputRef}
            id={nameId}
            name="name"
            type="text"
            autoComplete="name"
            maxLength={NAME_MAX_LENGTH}
            placeholder={t("nameDesGastes")}
            value={form.name}
            disabled={saving}
            onChange={(event) =>
              setForm((current) => ({ ...current, name: event.target.value }))
            }
            className="w-full rounded-xl border border-leaf/25 bg-surface px-3 py-3"
          />
        </div>

        <label className="flex items-center gap-2 text-sm font-bold">
          <input
            id={declinedId}
            name="declined"
            type="checkbox"
            checked={form.declined}
            disabled={saving || soldOut}
            onChange={(event) =>
              setForm((current) => ({ ...current, declined: event.target.checked }))
            }
            className="h-5 w-5 rounded border-leaf/40"
          />
          {t("ichSageAb")}
        </label>
        {soldOut ? (
          <p className="-mt-2 text-sm text-muted" role="status">
            {isOwner
              ? t("dasEventIstAusgebucht")
              : t("dasEventIstAusgebucht2")}
          </p>
        ) : null}

        {/* A declined guest doesn't come: times, extra people and "Ich bringe
            was mit" are greyed out (their values are kept for un-declining,
            but not saved - see declinedGuestSchema). */}
        <fieldset disabled={form.declined} className="space-y-4 transition-opacity disabled:opacity-40">
          <div>
            <label htmlFor={additionalId} className="mb-1 block text-sm font-bold">
              {t("zusatzlichePersonen")}
            </label>
            <input
              id={additionalId}
              name="additionalGuests"
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_ADDITIONAL_GUESTS}
              step={1}
              value={form.additionalGuests}
              disabled={saving}
              onChange={(event) => {
                const rawValue = event.target.value;
                setForm((current) => ({
                  ...current,
                  additionalGuests: rawValue,
                  additionalGuestNames: resizeAdditionalGuestNames(
                    rawValue,
                    current.additionalGuestNames,
                  ),
                }));
              }}
              className="w-full rounded-xl border border-leaf/25 bg-surface px-3 py-3"
            />
          </div>

          {form.additionalGuestNames.length > 0 ? (
            <div className="space-y-2 rounded-xl border border-leaf/15 bg-leaf/5 p-3">
              <p className="text-sm font-bold">{t("namenDerZusatzlichenPersonen")}</p>
              {form.additionalGuestNames.map((additionalName, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={NAME_MAX_LENGTH}
                    aria-label={t("nameGastIndex1", { index1: index + 1 })}
                    placeholder={t("companionPlaceholder", { index1: index + 1 })}
                    value={additionalName}
                    disabled={saving}
                    onChange={(event) => {
                      const value = event.target.value;
                      setForm((current) => {
                        const names = current.additionalGuestNames.slice();
                        names[index] = value;
                        return { ...current, additionalGuestNames: names };
                      });
                    }}
                    className="min-w-0 flex-1 rounded-xl border border-leaf/25 bg-surface px-3 py-2"
                  />
                  <Button
                    variant="outline-danger"
                    size="icon"
                    aria-label={t("removeCompanion", { name: additionalName || t("companionName", { index1: index + 1 }) })}
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        ...removeAdditionalGuestName(
                          index,
                          current.additionalGuestNames,
                        ),
                      }))
                    }
                    disabled={saving}
                  >
                    <TrashIcon />
                  </Button>
                </div>
              ))}
            </div>
          ) : null}

          <fieldset>
            <legend className="mb-1 block text-sm font-bold">{t("ankunftszeit")}</legend>
            <label className="mb-2 flex items-center gap-2 text-sm">
              <input
                name="arrivalUnknown"
                type="checkbox"
                checked={form.arrivalUnknown}
                disabled={saving}
                onChange={(event) =>
                  setForm((current) => ({ ...current, arrivalUnknown: event.target.checked }))
                }
                className="h-5 w-5 rounded border-leaf/40"
              />
              {t("weissIchNochNicht")}
            </label>
            {/* Greyed out while the arrival is unknown; the times are kept for
                unticking, but not saved. */}
            <div
              className={`flex gap-2 transition-opacity ${form.arrivalUnknown ? "opacity-40" : ""}`}
            >
              <label className="flex flex-1 items-center gap-2 text-sm">
                <span className="shrink-0">{t("von")}</span>
                <input
                  id={arrivalId}
                  name="arrivalTime"
                  type="time"
                  value={form.arrivalTime}
                  disabled={saving || form.arrivalUnknown}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      arrivalTime: event.target.value,
                    }))
                  }
                  className="w-full min-w-0 rounded-xl border border-leaf/25 bg-surface px-3 py-3"
                />
              </label>
              <label className="flex flex-1 items-center gap-2 text-sm">
                <span className="shrink-0">{t("bis")}</span>
                <input
                  name="arrivalEndTime"
                  type="time"
                  value={form.arrivalEndTime}
                  disabled={saving || form.arrivalUnknown}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      arrivalEndTime: event.target.value,
                    }))
                  }
                  className="w-full min-w-0 rounded-xl border border-leaf/25 bg-surface px-3 py-3"
                />
              </label>
            </div>
            <p className="mt-1 text-xs text-muted">{t("optionalAuchBisKannst")}</p>
        </fieldset>

        <fieldset>
          <legend className="mb-1 block text-sm font-bold">{t("ichBleibeBis")}</legend>
          <div className="flex gap-2">
            <label className="flex flex-1 items-center gap-2 text-sm">
              <span className="shrink-0">{t("von")}</span>
              <input
                name="departureTime"
                type="time"
                value={form.departureTime}
                disabled={saving}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    departureTime: event.target.value,
                  }))
                }
                className="w-full min-w-0 rounded-xl border border-leaf/25 bg-surface px-3 py-3"
              />
            </label>
            <label className="flex flex-1 items-center gap-2 text-sm">
              <span className="shrink-0">{t("bis")}</span>
              <input
                name="departureEndTime"
                type="time"
                value={form.departureEndTime}
                disabled={saving}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    departureEndTime: event.target.value,
                  }))
                }
                className="w-full min-w-0 rounded-xl border border-leaf/25 bg-surface px-3 py-3"
              />
            </label>
          </div>
          <p className="mt-1 text-xs text-muted">{t("optionalFallsDuSchon")}</p>
        </fieldset>

        <div>
          <label className="flex items-center gap-2 text-sm font-bold">
            <input
              id={bringingId}
              name="bringingSomething"
              type="checkbox"
              checked={form.bringingSomething}
              disabled={saving}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  bringingSomething: event.target.checked,
                }))
              }
              className="h-5 w-5 rounded border-leaf/40"
            />
            {t("ichBringeWasMit")}
          </label>

          {form.bringingSomething ? (
            <input
              id={bringingDescriptionId}
              name="bringingDescription"
              type="text"
              maxLength={BRINGING_DESCRIPTION_MAX_LENGTH}
              placeholder={t("wasBringstDuMit")}
              value={form.bringingDescription}
              disabled={saving}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  bringingDescription: event.target.value,
                }))
              }
              className="mt-2 w-full rounded-xl border border-leaf/25 bg-surface px-3 py-3"
            />
          ) : null}
          {form.bringingSomething ? (
            <CharCounter length={form.bringingDescription.length} max={BRINGING_DESCRIPTION_MAX_LENGTH} />
          ) : null}
        </div>
        </fieldset>

        <div>
          <label className="flex items-center gap-2 text-sm font-bold">
            <input
              id={messageCheckboxId}
              name="hasMessage"
              type="checkbox"
              checked={form.hasMessage}
              disabled={saving}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  hasMessage: event.target.checked,
                }))
              }
              className="h-5 w-5 rounded border-leaf/40"
            />
            {t("nachrichtHinzufugen")}
          </label>

          {form.hasMessage ? (
            <textarea
              id={messageId}
              name="message"
              rows={3}
              maxLength={MESSAGE_MAX_LENGTH}
              placeholder={t("deineNachricht")}
              value={form.message}
              disabled={saving}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  message: event.target.value,
                }))
              }
              className="mt-2 w-full rounded-xl border border-leaf/25 bg-surface px-3 py-3"
            />
          ) : null}
          {form.hasMessage ? <CharCounter length={form.message.length} max={MESSAGE_MAX_LENGTH} /> : null}
        </div>

        {/* The owner's own checkboxes ("Bereits bezahlt" ...). Not in the
            greyed-out part: whoever declines may still have paid. */}
        {guestCheckboxes.length > 0 ? (
          <div className="space-y-3">
            {guestCheckboxes.map((box) => (
              <label key={box.id} className="flex items-center gap-2 text-sm font-bold">
                <input
                  name="checkedBoxes"
                  value={box.id}
                  type="checkbox"
                  checked={form.checkedBoxes.includes(box.id)}
                  disabled={saving}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    setForm((current) => ({
                      ...current,
                      checkedBoxes: checked
                        ? [...current.checkedBoxes, box.id]
                        : current.checkedBoxes.filter((id) => id !== box.id),
                    }));
                  }}
                  className="h-5 w-5 shrink-0 rounded border-leaf/40"
                />
                {box.label}
              </label>
            ))}
          </div>
        ) : null}

        {!isOwner ? (
          <RecaptchaCheckbox onTokenChange={setRecaptchaToken} resetSignal={recaptchaReset} />
        ) : null}

        <p className="text-xs text-muted">
          {t.rich("visibilityNote", {
            privacy: (chunks) => (
              <LegalLink document="privacy" className="underline underline-offset-2 hover:text-leaf-dark">
                {chunks}
              </LegalLink>
            ),
          })}
        </p>

        {fieldError || submitError ? (
          <p className="text-sm text-danger" role="alert">
            {fieldError ?? submitError}
          </p>
        ) : null}
      </div>
    </FormModal>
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
