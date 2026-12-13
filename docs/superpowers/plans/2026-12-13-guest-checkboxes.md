# Eigene Checkboxen für Gäste - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Owner legen pro Event 0-5 benannte Checkboxen an; Gäste haken sie im Gästeformular an; das Info-Fenster der Gästeliste (Spalte "Nachricht" -> "Information") zeigt Nachricht und alle Haken.

**Architecture:** `events.guest_checkboxes` (jsonb `[{id,label}]`) und `guests.checked_boxes` (text[] mit Kennungen). Eine reine Lib-Datei `src/lib/guest-checkboxes.ts` enthält Typ, Grenzen, Validierung und Filter; Event-Service (create/PATCH) und Guest-Service benutzen sie. UI: neues Editor-Bauteil im `EventDialog`, Checkboxen im `GuestModal`, gemeinsame Anzeige im Info- und Abgesagt-Fenster.

**Tech Stack:** Next.js (siehe AGENTS.md: vor Next-spezifischem Code `node_modules/next/dist/docs/` lesen), React, next-intl, zod, Drizzle + Supabase/Postgres, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-13-guest-checkboxes-design.md`

## Global Constraints

- Höchstens **5** Checkboxen pro Event; Bezeichnung **1-60** Zeichen, getrimmt; Kennung = UUID, eindeutig pro Event.
- Gilt für jedes Event (kein Plan-Gate).
- Texte in **de, en, ru** gleichzeitig; nur `-`, nie lange Striche (`src/no-long-dash.test.ts`).
- Rechtstexte: Änderung in allen drei Sprachen, `PRIVACY_VERSION` auf `"2026-12-13"`, `legal-parity.test.ts` muss grün sein.
- **Keine Commits** (Nutzer committet selbst) - die üblichen Commit-Schritte entfallen.
- Migration nur als Datei schreiben; **auf die Datenbank erst nach Rückfrage beim Nutzer** anwenden.
- APIs bleiben JSON (token-fähig, geplante App).
- Spaltenkopf: de "Information", en "Information", ru "Информация".

## Review Focus

1. Owner entfernt eine Checkbox, während ein Gast das Formular offen hat -> Speichern klappt, der fremde Haken wird verworfen (Test in Task 2).
2. Owner benennt eine Checkbox um -> Haken der Gäste bleiben (gleiche Kennung; Test in Task 1: Umbenennen behält id; Task 4 schickt bestehende ids unverändert).
3. Abgesagter Gast mit Haken -> Haken werden gespeichert und im Abgesagt-Fenster gezeigt (Test in Task 1 für `declinedGuestSchema`).
4. Altes Event / alter Client ohne `guestCheckboxes` bzw. `checkedBoxes` im Body -> funktioniert wie bisher, leere Listen (Tests in Task 1 und 2).
5. Event ohne Checkboxen und Gast ohne Nachricht -> Info-Symbol bleibt blass wie bisher, kein leeres Fenster (Task 5, Prüfung im Browser).

---

### Task 1: Datenmodell, Lib und Validierung

**Files:**
- Create: `supabase/migrations/2026-12-13-add-guest-checkboxes.sql`
- Create: `src/lib/guest-checkboxes.ts`
- Create: `src/lib/guest-checkboxes.test.ts`
- Modify: `src/db/schema.ts` (events + guests)
- Modify: `src/lib/types.ts` (`GuestDto`)
- Modify: `src/lib/validation.ts` (`GuestInput`, `guestBaseSchema`, `guestInputSchema`, `declinedGuestSchema`)
- Modify: `src/lib/validation.test.ts`
- Modify: `messages/de.json`, `messages/en.json`, `messages/ru.json` (`errors`)

**Interfaces:**
- Produces (`src/lib/guest-checkboxes.ts`):
  - `export type GuestCheckbox = { id: string; label: string }`
  - `export const MAX_GUEST_CHECKBOXES = 5`
  - `export const GUEST_CHECKBOX_LABEL_MAX_LENGTH = 60`
  - `export function validateGuestCheckboxes(value: unknown): FieldResult<GuestCheckbox[]>` (null/undefined -> `[]`)
  - `export function filterCheckedBoxes(checked: string[], boxes: GuestCheckbox[]): string[]` (nur bekannte ids, Reihenfolge der Event-Liste, ohne Duplikate)
- Produces: `GuestInput.checkedBoxes: string[]`, `GuestDto.checkedBoxes: string[]`, Drizzle `events.guestCheckboxes: GuestCheckbox[]`, `guests.checkedBoxes: string[]`.
- Neue Error-Keys: `guestCheckboxesInvalid`, `guestCheckboxesTooMany` (`{max}`), `guestCheckboxLabelTooLong` (`{max}`), `checkedBoxesInvalid`.

- [ ] **Step 1: Migration schreiben**

```sql
-- Eigene Checkboxen für Gäste: bis zu 5 benannte Checkboxen pro Event
-- ([{ "id": uuid, "label": text }]) und die angehakten Kennungen pro Gast.
-- Additiv - alter Code ignoriert beide Spalten.
alter table public.events
  add column guest_checkboxes jsonb not null default '[]'::jsonb
  check (jsonb_typeof(guest_checkboxes) = 'array' and jsonb_array_length(guest_checkboxes) <= 5);
alter table public.guests
  add column checked_boxes text[] not null default '{}';
```

- [ ] **Step 2: Failing tests schreiben** in `src/lib/guest-checkboxes.test.ts`

```ts
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
it("accepts missing / null as no checkboxes", () => {
  expect(validateGuestCheckboxes(undefined)).toEqual({ ok: true, value: [] });
  expect(validateGuestCheckboxes(null)).toEqual({ ok: true, value: [] });
});
it("trims labels and keeps ids", () => {
  expect(validateGuestCheckboxes([{ id: A, label: "  Bereits bezahlt " }]))
    .toEqual({ ok: true, value: [{ id: A, label: "Bereits bezahlt" }] });
});
it("rejects more than 5", () => {
  const six = Array.from({ length: 6 }, () => ({ id: crypto.randomUUID(), label: "x" }));
  expect(validateGuestCheckboxes(six)).toEqual({ ok: false, error: err("guestCheckboxesTooMany", { max: 5 }) });
});
it("rejects a 61-char label", () => {
  expect(validateGuestCheckboxes([{ id: A, label: "x".repeat(61) }]))
    .toEqual({ ok: false, error: err("guestCheckboxLabelTooLong", { max: 60 }) });
});
it("accepts a 60-char label", () => { /* ok: true */ });
it("rejects empty label, non-uuid id, duplicate ids, non-array", () => {
  // each -> { ok: false, error: err("guestCheckboxesInvalid") }
});
it("filterCheckedBoxes drops unknown ids and duplicates, keeps event order", () => {
  expect(filterCheckedBoxes([B, "gone", A, B], [{ id: A, label: "a" }, { id: B, label: "b" }])).toEqual([A, B]);
});
```

- [ ] **Step 3: Failing tests in `src/lib/validation.test.ts` ergänzen**

```ts
// guest input: checkedBoxes
expect(validateGuestInput({ ...validGuest })).toMatchObject({ ok: true, data: { checkedBoxes: [] } }); // fehlt -> []
expect(validateGuestInput({ ...validGuest, checkedBoxes: [A, A] })).toMatchObject({ ok: true, data: { checkedBoxes: [A] } });
expect(validateGuestInput({ ...validGuest, checkedBoxes: "x" })).toEqual({ ok: false, error: err("checkedBoxesInvalid") });
// declined guest keeps checkedBoxes
expect(validateGuestInput({ name: "Anna", declined: true, checkedBoxes: [A] }))
  .toMatchObject({ ok: true, data: { declined: true, checkedBoxes: [A] } });
```
(`validGuest` = das im Test bereits verwendete gültige Gast-Objekt.)

- [ ] **Step 4: Tests laufen lassen** - `npx vitest run src/lib/guest-checkboxes.test.ts src/lib/validation.test.ts` -> FAIL (Funktionen/Feld fehlen).

- [ ] **Step 5: Implementieren**
  - `src/lib/guest-checkboxes.ts` mit zod; ids prüfen via `isUuid` aus `validation.ts`; Fehler via `err(...)`. Format `FieldResult` aus `validation.ts`.
  - `validation.ts`: `checkedBoxes: z.array(z.string().max(64), { error: msg("checkedBoxesInvalid") }).max(MAX_GUEST_CHECKBOXES, msg("checkedBoxesInvalid")).optional()` in `guestBaseSchema` und `declinedGuestSchema`; im Ergebnis dedupliziert (`[...new Set(...)]`), fehlend -> `[]`. (Das eigentliche Filtern auf die Event-ids macht der Service.)
  - `schema.ts`: `guestCheckboxes: jsonb("guest_checkboxes").$type<GuestCheckbox[]>().notNull().default([])`, `checkedBoxes: text("checked_boxes").array().notNull().default([])` mit kurzem Kommentar wie bei den Nachbarfeldern.
  - `types.ts`: `checkedBoxes: string[]` in `GuestDto`.
  - Error-Texte (de / en / ru):
    - `guestCheckboxesInvalid`: "Die Checkboxen für Gäste sind ungültig." / "The guest checkboxes are invalid." / "Флажки для гостей недействительны."
    - `guestCheckboxesTooMany`: "Höchstens {max} Checkboxen für Gäste." / "At most {max} guest checkboxes." / "Не более {max} флажков для гостей."
    - `guestCheckboxLabelTooLong`: "Eine Checkbox-Bezeichnung darf höchstens {max} Zeichen lang sein." / "A checkbox label can be at most {max} characters long." / "Название флажка может содержать не более {max} символов."
    - `checkedBoxesInvalid`: "Die Auswahl der Checkboxen ist ungültig." / "The checkbox selection is invalid." / "Выбор флажков недействителен."

- [ ] **Step 6: Tests + Typecheck** - `npx vitest run src/lib` -> PASS; `npx tsc --noEmit` -> nur Fehler an Stellen, die Task 2 behebt (fehlendes `checkedBoxes` in `toGuestDto`/Repository); notieren, nicht hier fixen.

---

### Task 2: Server - Event erstellen/ändern, Gast speichern, Seitenansicht

**Files:**
- Modify: `src/services/event-service.ts` (`createEventForOwner` input + `updateEventForOwner` Schleife/`hasAnyUpdate`/`updateEvent`)
- Modify: `src/app/api/events/route.ts` (`guestCheckboxes` durchreichen)
- Modify: `src/repositories/event-repository.ts` (`createEvent` input `guestCheckboxes`; neu `getEventGuestCheckboxes`)
- Modify: `src/repositories/guest-repository.ts` (Insert/Update-Werte `checkedBoxes`)
- Modify: `src/services/guest-service.ts` (`toGuestDto`, `createGuestForEvent`, `updateGuestForEvent`)
- Modify: `src/services/event-view-service.ts` (`EventViewData.guestCheckboxes`)
- Test: `src/services/event-service.test.ts`, `src/services/guest-service.test.ts`, `src/services/event-view-service.test.ts`

**Interfaces:**
- Consumes: `validateGuestCheckboxes`, `filterCheckedBoxes`, `GuestCheckbox` (Task 1).
- Produces:
  - `getEventGuestCheckboxes(eventId: string): Promise<GuestCheckbox[]>` (unbekanntes Event -> `[]`)
  - `POST /api/events` und `PATCH /api/events/[id]` akzeptieren `guestCheckboxes: GuestCheckbox[]` (PATCH ersetzt die ganze Liste).
  - `EventViewData.guestCheckboxes: GuestCheckbox[]`; `GuestDto.checkedBoxes` in allen Guest-Antworten.

- [ ] **Step 1: Failing tests**
  - event-service: `createEventForOwner(owner, { ..., guestCheckboxes: [{ id: A, label: "Bereits bezahlt" }] })` -> `createEvent` mit `guestCheckboxes: [{ id: A, label: "Bereits bezahlt" }]` aufgerufen; ohne Feld -> `guestCheckboxes: []`; ungültig (6 Stück) -> `{ ok: false, status: 400, error: err("guestCheckboxesTooMany", { max: 5 }) }` und `createEvent` nicht aufgerufen.
  - event-service: `updateEventForOwner(id, owner, { guestCheckboxes: [] })` -> `updateEvent` mit `{ guestCheckboxes: [] }` (zählt als Update, kein `noValidField`); ungültig -> 400 mit Fehler aus Task 1.
  - guest-service: mit `getEventGuestCheckboxes` gemockt auf `[{ id: A, label: "a" }]` -> `createGuestForEvent(..., { ...valid, checkedBoxes: [A, "gone"] })` ruft `createGuest` mit `checkedBoxes: [A]`; gleiches für `updateGuestForEvent`.
  - event-view-service: Ansicht enthält `guestCheckboxes` aus dem Event-Datensatz.

- [ ] **Step 2: Laufen lassen** - `npx vitest run src/services` -> die neuen Tests FAIL.

- [ ] **Step 3: Implementieren**
  - Event-Service: in der Schleife `if (key === "guestCheckboxes") { ... checkboxesUpdate = validation.value; continue; }` nach dem Muster von `maxGuests`; `checkboxesUpdate !== undefined` in `hasAnyUpdate` und im `updateEvent`-Aufruf.
  - Guest-Service: nach `validateGuestInput` `checkedBoxes: filterCheckedBoxes(validation.data.checkedBoxes, await getEventGuestCheckboxes(eventId))` setzen, bevor `createGuest`/`updateGuest` aufgerufen wird. Mock in `guest-service.test.ts` für `getEventGuestCheckboxes` ergänzen (Standard `[]`).
  - `toGuestDto`: `checkedBoxes: row.checkedBoxes`.

- [ ] **Step 4: Tests + Typecheck** - `npx vitest run` -> PASS; `npx tsc --noEmit` -> nur noch UI-Fehler, die Task 3-5 beheben (falls welche).

---

### Task 3: Checkbox-Editor im Event-Dialog (Erstellen + Einstellungen)

**Files:**
- Create: `src/components/GuestCheckboxFields.tsx`
- Modify: `src/components/EventDialog.tsx` (Prop `event.guestCheckboxes` im settings-Modus, State, Senden)
- Modify: `src/components/ThemeEditButton.tsx`, `src/components/Header.tsx`, `src/app/event/[slug]/page.tsx` (`guestCheckboxes` durchreichen wie `maxGuests`)
- Modify: `messages/*.json` (`eventDialog`)

**Interfaces:**
- Consumes: `GuestCheckbox`, `MAX_GUEST_CHECKBOXES`, `GUEST_CHECKBOX_LABEL_MAX_LENGTH`, `validateGuestCheckboxes` (Task 1); `EventViewData.guestCheckboxes` (Task 2).
- Produces: `GuestCheckboxFields({ value: GuestCheckbox[]; onChange: (next: GuestCheckbox[]) => void; disabled?: boolean })`.

- [ ] **Step 1: `GuestCheckboxFields` bauen** - Überschrift-Label "Checkboxen für Gäste", je Eintrag ein Textfeld (`maxLength=60`, Platzhalter z. B. "z. B. Bereits bezahlt") + Entfernen-Knopf (Mülleimer-Icon, aria-label mit Bezeichnung), darunter "+ Checkbox hinzufügen" (neuer Eintrag `{ id: crypto.randomUUID(), label: "" }`, ausgeblendet ab 5), Hinweistext. Optik wie der Block "Teilnehmerzahl begrenzen".
- [ ] **Step 2: In `EventDialog` einbauen** - unter dem Block Teilnehmerzahl (settings) bzw. an gleicher Stelle im create-Modus. Beim Speichern: leere Bezeichnungen herausfiltern, `validateGuestCheckboxes` clientseitig, Fehler via `errorText`. Create: im POST-Body `guestCheckboxes`. Settings: nur senden, wenn sich die Liste (ids + labels, Reihenfolge) gegenüber dem Original geändert hat.
- [ ] **Step 3: Texte** (`eventDialog`, de / en / ru):
  - `guestCheckboxesTitle`: "Checkboxen für Gäste" / "Checkboxes for guests" / "Флажки для гостей"
  - `guestCheckboxPlaceholder`: "z. B. Bereits bezahlt" / "e.g. Already paid" / "например, Уже оплачено"
  - `guestCheckboxAdd`: "+ Checkbox hinzufügen" / "+ Add checkbox" / "+ Добавить флажок"
  - `guestCheckboxRemove`: "Checkbox {label} entfernen" / "Remove checkbox {label}" / "Удалить флажок {label}"
  - `guestCheckboxesHint`: "Bis zu 5 Checkboxen, die Gäste beim Eintragen anhaken können. Alle Gäste sehen die Haken in der Gästeliste." / "Up to 5 checkboxes guests can tick when they sign up. All guests see the ticks in the guest list." / "До 5 флажков, которые гости могут отметить при записи. Все гости видят отметки в списке гостей."
- [ ] **Step 4: Prüfen** - `npx tsc --noEmit`, `npm run lint`, `npx vitest run src/no-long-dash.test.ts` -> PASS.

---

### Task 4: Checkboxen im Gästeformular

**Files:**
- Modify: `src/components/GuestModal.tsx` (Prop `guestCheckboxes`, `FormState.checkedBoxes`, Initialwerte, Senden)
- Modify: `src/components/GuestSection.tsx` (Prop `guestCheckboxes?: GuestCheckbox[]`, Standard `[]`, an `GuestModal` geben)
- Modify: `src/app/event/[slug]/page.tsx` (`guestCheckboxes={view.guestCheckboxes}` an `GuestSection`)

**Interfaces:**
- Consumes: `GuestCheckbox` (Task 1), `GuestDto.checkedBoxes` (Task 2).
- Produces: `GuestSection` Prop `guestCheckboxes: GuestCheckbox[]` (Task 5 nutzt sie weiter).

- [ ] **Step 1: Formular erweitern** - nach dem Block "Nachricht hinzufügen", außerhalb des `fieldset disabled={form.declined}`: je Event-Checkbox eine `<input type="checkbox">` mit ihrer Bezeichnung, gleiche Optik wie "Nachricht hinzufügen". Bearbeiten startet mit `guest.checkedBoxes`, Neu mit `[]`. `checkedBoxes` geht in `validateGuestInput` und in den Request-Body. Ohne Event-Checkboxen wird nichts gerendert.
- [ ] **Step 2: Prüfen** - `npx tsc --noEmit`, `npm run lint` -> PASS.

---

### Task 5: Gästeliste - Spalte "Information" und Info-Fenster

**Files:**
- Create: `src/components/GuestCheckboxSummary.tsx`
- Modify: `src/components/GuestList.tsx` (Prop `guestCheckboxes`, Spaltenkopf)
- Modify: `src/components/GuestItem.tsx` (Prop `hasCheckboxes: boolean`; Symbol aktiv bei `guest.hasMessage || hasCheckboxes`)
- Modify: `src/components/MessageDetailsDialog.tsx` (Prop `guestCheckboxes`; Titel, Nachricht nur wenn vorhanden, Zusammenfassung)
- Modify: `src/components/DeclinedDetailsDialog.tsx` (Prop `guestCheckboxes`; Zusammenfassung unter der Nachricht)
- Modify: `src/components/GuestSection.tsx` (Props weitergeben)
- Modify: `messages/*.json` (`guest`)

**Interfaces:**
- Consumes: `GuestSection` Prop `guestCheckboxes` (Task 4), `GuestDto.checkedBoxes`.
- Produces: `GuestCheckboxSummary({ boxes: GuestCheckbox[]; checked: string[] })` - Liste mit ☑/☐ (SVG-Kästchen, Haken farbig `text-leaf`, leer `text-muted`) und Bezeichnung; Screenreader-Text "Ja"/"Nein".

- [ ] **Step 1: `GuestCheckboxSummary` bauen**; rendert nichts bei leerer `boxes`.
- [ ] **Step 2: Fenster anpassen** - `MessageDetailsDialog`: Titel `t("informationTitle", { name })`, darunter Nachricht (mit Label `nachricht2`, nur wenn `hasMessage && message`), darunter `GuestCheckboxSummary`. `DeclinedDetailsDialog`: Zusammenfassung unter der Nachricht.
- [ ] **Step 3: Liste anpassen** - `GuestList` Spaltenkopf `t("information")`; `GuestItem` macht das Symbol klickbar, wenn `guest.hasMessage || hasCheckboxes`, sonst blass wie bisher. aria-label `t("informationVonNameAnzeigen", { name })`; title bei Nachricht weiter `hatEineNachrichtHinterlassen`, sonst `informationAnzeigen`.
- [ ] **Step 4: Texte** (`guest`, de / en / ru):
  - `information`: "Information" / "Information" / "Информация"
  - `informationTitle`: "Information von {name}" / "Information from {name}" / "Информация от {name}"
  - `informationVonNameAnzeigen`: "Information von {name} anzeigen" / "Show information from {name}" / "Показать информацию от {name}"
  - `informationAnzeigen`: "Information anzeigen" / "Show information" / "Показать информацию"
  - `checkboxYes` / `checkboxNo`: "Ja" / "Nein", "Yes" / "No", "Да" / "Нет"
  - Nicht mehr benutzte Keys (z. B. `guest.nachricht`, `nachrichtVonNameAnzeigen`) in allen drei Sprachen entfernen, falls nirgends sonst verwendet (`grep` vorher).
- [ ] **Step 5: Prüfen** - `npx tsc --noEmit`, `npm run lint`, `npx vitest run` -> PASS.

---

### Task 6: Datenschutzerklärung, Gesamtprüfung, Browser

**Files:**
- Modify: `src/components/legal/PrivacyDe.tsx`, `PrivacyEn.tsx`, `PrivacyRu.tsx` (Abschnitt "8. Anmeldung als Gast", Liste)
- Modify: `src/lib/legal-info.ts` (`PRIVACY_VERSION = "2026-12-13"`)

- [ ] **Step 1: Listenpunkt ergänzen** (nach "eine Nachricht an den Veranstalter"):
  - de: "optional: Haken bei Checkboxen, die der Veranstalter festgelegt hat (z. B. „Bereits bezahlt“)"
  - en: "optional: ticks for checkboxes set by the organizer (e.g. “Already paid”)"
  - ru: "по желанию: отметки во флажках, заданных организатором (например, «Уже оплачено»)"
- [ ] **Step 2: Version erhöhen** und `npx vitest run src/components/legal src/app/sitemap.test.ts` -> PASS.
- [ ] **Step 3: Gesamtlauf** - `npx vitest run`, `npx tsc --noEmit`, `npm run lint` -> alles grün.
- [ ] **Step 4: Migration** - Nutzer fragen, ob sie auf die Datenbank angewendet werden soll (ohne sie schlägt jede Abfrage auf die neuen Spalten fehl). Erst danach im Browser prüfen.
- [ ] **Step 5: Browser** (`preview_start`, eigener Dev-Server danach wieder stoppen): Event mit 2 Checkboxen anlegen; Gast mit einem Haken eintragen; Gästeliste: Spalte "Information", Info-Fenster zeigt ☑/☐; Checkbox in den Einstellungen umbenennen -> Haken bleibt; eine entfernen -> verschwindet im Fenster; Gast absagen mit Haken -> Abgesagt-Fenster zeigt ihn; Event ohne Checkboxen + Gast ohne Nachricht -> Symbol blass; mobile Breite prüfen. Screenshot als Nachweis.
