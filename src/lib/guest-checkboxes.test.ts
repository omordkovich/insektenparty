import { describe, expect, it } from "vitest";
import { err } from "@/i18n/errors";
import { filterCheckedBoxes, validateGuestCheckboxes } from "@/lib/guest-checkboxes";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const INVALID = { ok: false, error: err("guestCheckboxesInvalid") };

describe("validateGuestCheckboxes", () => {
  it("accepts missing / null as no checkboxes", () => {
    expect(validateGuestCheckboxes(undefined)).toEqual({ ok: true, value: [] });
    expect(validateGuestCheckboxes(null)).toEqual({ ok: true, value: [] });
    expect(validateGuestCheckboxes([])).toEqual({ ok: true, value: [] });
  });

  it("trims labels and keeps ids and order", () => {
    expect(
      validateGuestCheckboxes([
        { id: A, label: "  Bereits bezahlt " },
        { id: B, label: "Auto" },
      ]),
    ).toEqual({
      ok: true,
      value: [
        { id: A, label: "Bereits bezahlt" },
        { id: B, label: "Auto" },
      ],
    });
  });

  it("drops unknown extra properties", () => {
    expect(validateGuestCheckboxes([{ id: A, label: "x", checked: true }])).toEqual({
      ok: true,
      value: [{ id: A, label: "x" }],
    });
  });

  it("rejects more than 5", () => {
    const six = Array.from({ length: 6 }, () => ({ id: crypto.randomUUID(), label: "x" }));
    expect(validateGuestCheckboxes(six)).toEqual({ ok: false, error: err("guestCheckboxesTooMany", { max: 5 }) });
    expect(validateGuestCheckboxes(six.slice(0, 5)).ok).toBe(true);
  });

  it("accepts 60 and rejects 61 characters", () => {
    expect(validateGuestCheckboxes([{ id: A, label: "x".repeat(60) }]).ok).toBe(true);
    expect(validateGuestCheckboxes([{ id: A, label: "x".repeat(61) }])).toEqual({
      ok: false,
      error: err("guestCheckboxLabelTooLong", { max: 60 }),
    });
  });

  it("rejects empty labels, bad ids, duplicate ids and non-arrays", () => {
    expect(validateGuestCheckboxes([{ id: A, label: "   " }])).toEqual(INVALID);
    expect(validateGuestCheckboxes([{ id: "abc", label: "x" }])).toEqual(INVALID);
    expect(validateGuestCheckboxes([{ label: "x" }])).toEqual(INVALID);
    expect(validateGuestCheckboxes([{ id: A, label: 5 }])).toEqual(INVALID);
    expect(
      validateGuestCheckboxes([
        { id: A, label: "x" },
        { id: A, label: "y" },
      ]),
    ).toEqual(INVALID);
    expect(validateGuestCheckboxes("x")).toEqual(INVALID);
    expect(validateGuestCheckboxes({ id: A, label: "x" })).toEqual(INVALID);
  });
});

describe("filterCheckedBoxes", () => {
  const boxes = [
    { id: A, label: "a" },
    { id: B, label: "b" },
  ];

  it("drops unknown ids and duplicates, keeps the event's order", () => {
    expect(filterCheckedBoxes([B, "gone", A, B], boxes)).toEqual([A, B]);
  });

  it("returns nothing without checkboxes", () => {
    expect(filterCheckedBoxes([A], [])).toEqual([]);
  });
});
