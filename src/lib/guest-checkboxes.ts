import { z } from "zod";
import { err } from "@/i18n/errors";
import type { FieldResult } from "@/lib/validation";

// "Checkboxen für Gäste": up to 5 named checkboxes per event (e.g. "Bereits
// bezahlt") that guests tick in the guest form. A guest stores the ids it
// ticked, so renaming a checkbox keeps the ticks and removing one drops them.
export type GuestCheckbox = { id: string; label: string };

export const MAX_GUEST_CHECKBOXES = 5;
export const GUEST_CHECKBOX_LABEL_MAX_LENGTH = 60;

const INVALID = err("guestCheckboxesInvalid");

const entrySchema = z.object({
  id: z.uuid(),
  label: z.string().trim().min(1),
});

// Missing or null = no checkboxes. The browser creates the ids.
export function validateGuestCheckboxes(value: unknown): FieldResult<GuestCheckbox[]> {
  if (value === undefined || value === null) return { ok: true, value: [] };
  if (!Array.isArray(value)) return { ok: false, error: INVALID };
  if (value.length > MAX_GUEST_CHECKBOXES) {
    return { ok: false, error: err("guestCheckboxesTooMany", { max: MAX_GUEST_CHECKBOXES }) };
  }

  const boxes: GuestCheckbox[] = [];
  for (const raw of value) {
    const parsed = entrySchema.safeParse(raw);
    if (!parsed.success) return { ok: false, error: INVALID };
    if (parsed.data.label.length > GUEST_CHECKBOX_LABEL_MAX_LENGTH) {
      return { ok: false, error: err("guestCheckboxLabelTooLong", { max: GUEST_CHECKBOX_LABEL_MAX_LENGTH }) };
    }
    if (boxes.some((box) => box.id === parsed.data.id)) return { ok: false, error: INVALID };
    boxes.push({ id: parsed.data.id, label: parsed.data.label });
  }
  return { ok: true, value: boxes };
}

// The ticked ids that still belong to the event, in the event's order. A
// checkbox may have been removed while a guest had the form open.
export function filterCheckedBoxes(checked: string[], boxes: GuestCheckbox[]): string[] {
  return boxes.filter((box) => checked.includes(box.id)).map((box) => box.id);
}
