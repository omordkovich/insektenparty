# Einladungskarte Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. **No commit steps: the user commits themselves - never run git commit/push in this project.**

**Goal:** Im QR-Fenster kann der Gastgeber über "Einladungskarte erstellen" eine Karte im Design des Events (Randgrafiken, QR-Code, editierbare Texte) als PNG speichern oder teilen.

**Architecture:** Reiner, getesteter Kern in `src/lib/invitation-card.ts` (Vorgaben, Zeilen, Blöcke, Layout mit injizierter Messfunktion). Ein Client-Renderer zeichnet das Layout auf Canvas (wie das heutige QR-PNG). Ein Dialog nutzt denselben Zeilen-Editor und Browser-Speicher wie der Einladungstext, die beide dafür aus `InvitationTextDialog` herausgezogen werden.

**Tech Stack:** Next.js (App Router, siehe AGENTS.md: Doku in `node_modules/next/dist/docs/` lesen), React, next-intl, Tailwind, Canvas 2D, vitest.

**Spec:** `docs/superpowers/specs/2026-12-16-invitation-card-design.md`

## Global Constraints

- Nur "-" als Strich in jedem Text und jeder Sprache (`src/no-long-dash.test.ts`).
- Jeder neue UI-Text in `messages/de.json`, `en.json`, `ru.json` (Parität: `src/i18n/messages.test.ts`); en/ru muttersprachlich formuliert, nicht übersetzt.
- Kein Passwort auf der Karte.
- Kein externer Dienst, keine neue npm-Abhängigkeit, nichts serverseitig gespeichert.
- Karte: 1080 × 1528 px, Hintergrund `--surface-solid`, Text/QR `--leaf-dark` (über `qrColors`).
- Karten-Längengrenzen: Anrede 40, Einleitung 120, Aufforderung 120, Gruß 80.
- Kein git commit/push.

## Review Focus

1. Passwortgeschütztes Event: das Passwort darf nirgends auf der Karte stehen (Task 2 testet `invitationCardBlocks`).
2. Längster Titel + alle Felder auf Maximallänge: Layout passt in Kartenhöhe und Mittelspalte, nichts wird abgeschnitten außer dem Titel nach 3 Zeilen (Task 3).
3. Design ohne Randgrafiken ("schwarz") oder Grafik lädt nicht (Netz, CORS): Karte wird trotzdem gezeichnet, die Seite bleibt leer (Task 4, Schritt mit Fehlerpfad).
4. Termin "unknown"/"poll", kein Ort, kein Kontaktname: Zeilen entfallen bzw. die Abstimmungszeile spricht vom Code statt vom Link (Task 2).
5. Gespeicherte Formulierung länger als die Kartengrenzen oder kaputt (alte/handbearbeitete Einträge): wird auf Kartengrenzen gekürzt bzw. fällt auf Vorgaben zurück (Task 1 + 2).

---

### Task 1: Wording-Speicher und Zeilen-Editor wiederverwendbar machen

**Files:**
- Modify: `src/lib/invitation-text.ts` (`parseStoredWording`, Datums-/Ortslabels)
- Create: `src/lib/use-stored-wording.ts` (Hook, aus `InvitationTextDialog.tsx` Zeilen 33-66 + 102-107 herausgezogen)
- Create: `src/components/WordingLinesEditor.tsx` (die Zeilenliste aus `InvitationTextDialog.tsx` Zeilen 147-172)
- Modify: `src/components/InvitationTextDialog.tsx` (nutzt beide)
- Test: `src/lib/invitation-text.test.ts`

**Interfaces:**
- Produces:
  - `parseStoredWording(raw: string | null, defaults?: InvitationWording, maxLength?: Record<WordingKey, number>): InvitationWording` - `maxLength` default `WORDING_MAX_LENGTH`.
  - `whenText(facts: Pick<InvitationFacts, "dateMode" | "dateLabel" | "timeLabel">, locale: Locale, votingLabel?: string): string` - der bisher in `invitationLines` inline berechnete "Wann"-Wert; `votingLabel` ersetzt `LABELS[locale].voting`.
  - `factLabels(locale: Locale): { when: string; where: string }`.
  - `useStoredWording(storageKey: string, defaults: InvitationWording, maxLength?: Record<WordingKey, number>): { wording: InvitationWording; update(next: InvitationWording): void; reset(): void }`.
  - `<WordingLinesEditor lines={(InvitationLine | { kind: "custom"; key: string; node: ReactNode })[]} wording={InvitationWording} maxLength={Record<WordingKey, number>} onChange={(next: InvitationWording) => void} />` - `custom` rendert `node` als feste Zeile (für das QR-Symbol der Karte).

- [ ] **Step 1: Failing tests** in `invitation-text.test.ts`:
  - `parseStoredWording kuerzt auf uebergebene Grenzen`: `parseStoredWording(JSON.stringify({ greeting: "x".repeat(100) }), defaults, { greeting: 40, intro: 120, callToAction: 120, closing: 80 }).greeting` hat Länge 40.
  - `whenText`: `dateMode "fixed"` mit `dateLabel "12.07.2027"`, `timeLabel "18:00"` → `"12.07.2027, 18:00"`; `"unknown"` → `"Termin folgt"`; `"poll"` mit `votingLabel "X"` → `"X"`; `"fixed"` mit leeren Labels → `""`.
- [ ] **Step 2:** `npx vitest run src/lib/invitation-text.test.ts` → FAIL (`whenText` fehlt).
- [ ] **Step 3:** Implementieren; `invitationLines` nutzt jetzt `whenText`/`factLabels` (Verhalten unverändert). Hook und Editor herausziehen, `InvitationTextDialog` darauf umstellen (Aussehen und Verhalten identisch).
- [ ] **Step 4:** `npx vitest run src/lib/invitation-text.test.ts` → PASS (alle alten Tests auch). `npx tsc --noEmit` und `npm run lint` → ohne Fehler.

### Task 2: Karten-Inhalt (Vorgaben, Editor-Zeilen, Zeichen-Blöcke)

**Files:**
- Create: `src/lib/invitation-card.ts`
- Test: `src/lib/invitation-card.test.ts`

**Interfaces:**
- Consumes: `InvitationFacts`, `InvitationWording`, `InvitationLine`, `WordingKey`, `whenText`, `factLabels`, `parseStoredWording` (Task 1); `displayLink` (`qr-svg.ts`).
- Produces:
  - `CARD_WORDING_MAX_LENGTH: Record<WordingKey, number>` = `{ greeting: 40, intro: 120, callToAction: 120, closing: 80 }`.
  - `cardWordingDefaults(locale: Locale): InvitationWording`.
  - `cardWordingStorageKey(eventId: string): string` → `` `gastzilla:invitation-card-wording:${eventId}` ``.
  - `type CardLine = InvitationLine | { kind: "qr" }`; `invitationCardLines(facts: InvitationFacts, locale: Locale): CardLine[]` - Reihenfolge: greeting, intro, Titel, Wann, Wo, callToAction, qr, closing, Kontaktname (leere Fakten entfallen, **nie** Passwort oder Link-Zeile).
  - `type CardRole = "title" | "fact" | "wording" | "small"`; `type CardBlock = { kind: "text"; role: CardRole; text: string } | { kind: "qr" }`.
  - `invitationCardBlocks(facts: InvitationFacts, wording: InvitationWording, locale: Locale, options: { madeWith: string | null }): CardBlock[]` - Zeilen aus `invitationCardLines`; Titel = `title`, Wann/Wo = `fact`, Formulierungen = `wording` (leere entfallen); direkt nach `qr` ein `small`-Block mit `displayLink(facts.url)`; am Ende `small` mit `madeWith`, wenn nicht null.

Vorgaben (fest, so übernehmen):

| | greeting | intro | callToAction | closing |
|---|---|---|---|---|
| de | Hallo! | Herzliche Einladung zu: | Code scannen, zusagen und eintragen: | Ich freue mich! |
| en | Hi there! | You're invited to: | Scan the code to RSVP and sign up: | Hope to see you there! |
| ru | Привет! | Приглашаю вас на: | Отсканируйте код, чтобы ответить и записаться: | Жду вас! |

Abstimmungs-Label der Karte (`votingLabel` für `whenText`): de "wird abgestimmt - bitte über den Code abstimmen", en "being voted on - scan the code to vote", ru "идёт голосование - отсканируйте код, чтобы проголосовать".

- [ ] **Step 1: Failing tests** in `invitation-card.test.ts`:
  - `Vorgaben passen in die Grenzen` (alle drei Sprachen, jede Zeile `<= CARD_WORDING_MAX_LENGTH[key]`).
  - `Zeilenfolge`: volle Fakten (de, `dateMode "fixed"`) → `kind`/`text`-Folge `greeting, intro, "Sommerfest", "Wann: 12.07.2027, 18:00", "Wo: Gartenweg 3", callToAction, qr, closing, "Olga"`.
  - `kein Passwort`: Fakten mit `password: "geheim123"` → kein Block in `invitationCardBlocks(...)` enthält `"geheim123"`.
  - `leere Fakten entfallen`: `location: ""`, `contactName: ""` → keine "Wo:"-Zeile, keine Kontaktzeile.
  - `Abstimmung spricht vom Code`: `dateMode "poll"` → Wann-Zeile `"Wann: wird abgestimmt - bitte über den Code abstimmen"`.
  - `Link unter dem QR`: Block nach `{ kind: "qr" }` ist `{ kind: "text", role: "small", text: "gastzilla.de/event/sommerfest" }` bei `url: "https://gastzilla.de/event/sommerfest"`.
  - `madeWith`: `{ madeWith: null }` → letzter Block ist kein `small`-Block mit "GASTZILLA"; `{ madeWith: "Made with GASTZILLA" }` → letzter Block genau dieser.
  - `leere Formulierung entfällt`: `wording.intro = "  "` → kein `wording`-Block mit leerem Text.
  - `alte zu lange Formulierung`: `parseStoredWording(JSON.stringify({ intro: "x".repeat(300) }), cardWordingDefaults("de"), CARD_WORDING_MAX_LENGTH).intro` hat Länge 120.
- [ ] **Step 2:** `npx vitest run src/lib/invitation-card.test.ts` → FAIL (Modul fehlt).
- [ ] **Step 3:** `src/lib/invitation-card.ts` implementieren (frei von React/DOM).
- [ ] **Step 4:** `npx vitest run src/lib/invitation-card.test.ts` → PASS; `npx vitest run src/no-long-dash.test.ts` → PASS.

### Task 3: Karten-Layout (rein, mit Schrumpfen)

**Files:**
- Modify: `src/lib/invitation-card.ts`
- Test: `src/lib/invitation-card.test.ts`

**Interfaces:**
- Consumes: `CardBlock`, `CardRole` (Task 2); `wrapText`, `wrapLink` (`qr-svg.ts`).
- Produces:
  - `CARD = { width: 1080, height: 1528, side: 210, padding: 64, ... }` - Startwerte für Grafikstreifen (`side`, je Seite) und Ränder; Schriftgrößen/Zeilenhöhen/Abstände pro Rolle und QR-Größe (Start 400 px) legt der Umsetzer fest und passt sie in Task 5 nach Sichtprüfung an.
  - `type CardMeasure = (text: string, role: CardRole, fontSize: number) => number`.
  - `type CardItem = { kind: "text"; role: CardRole; lines: string[]; fontSize: number; lineHeight: number; top: number } | { kind: "qr"; top: number; size: number }`.
  - `layoutInvitationCard(blocks: CardBlock[], measure: CardMeasure): { items: CardItem[]; scale: number; column: { x: number; width: number } }`.

Algorithmus: Spalte = `CARD.width - 2 * (CARD.side + CARD.padding)` breit, mittig. Bei `scale = 1` alle Blöcke umbrechen (`title` mit `wrapText(..., 3)`, `small` mit `wrapLink`, sonst `wrapText` ohne praktische Zeilengrenze), Gesamthöhe summieren; passt sie nicht in `CARD.height - 2 * CARD.padding`, `scale` in Schritten von 0.05 senken (Schriften und QR skalieren mit) bis `MIN_SCALE = 0.7`. Inhalt vertikal mittig.

- [ ] **Step 1: Failing tests** mit Fake-Messung `const measure: CardMeasure = (t, _r, size) => t.length * size * 0.55`:
  - `kurzer Inhalt: scale 1, mittig`: Vorgabe-Blöcke (de) → `scale === 1`, Abstand oben gleich Abstand unten (± 1 px).
  - `Maximallängen passen`: alle Formulierungen auf Kartengrenze, Titel 200 Zeichen, Ort 200 Zeichen → letztes Item endet `<= CARD.height - CARD.padding`, `scale >= 0.7`.
  - `nichts ragt in die Grafiken`: für jedes Text-Item gilt `measure(line, role, fontSize) <= column.width` für jede Zeile.
  - `Titel max. 3 Zeilen`: Titel 400 Zeichen → Titel-Item `lines.length === 3`, letzte Zeile endet auf "…".
  - `QR-Item vorhanden`: genau ein `qr`-Item mit `size >= 280` bei Maximallängen (scanbar).
- [ ] **Step 2:** `npx vitest run src/lib/invitation-card.test.ts` → FAIL.
- [ ] **Step 3:** `layoutInvitationCard` implementieren.
- [ ] **Step 4:** `npx vitest run src/lib/invitation-card.test.ts` → PASS.

### Task 4: Canvas-Renderer

**Files:**
- Create: `src/lib/canvas-image.ts` (`loadImage` aus `ShareQrCode.tsx` hierher, mit optionalem `crossOrigin`)
- Create: `src/lib/invitation-card-render.ts` (Client)
- Modify: `src/components/ShareQrCode.tsx` (importiert `loadImage`)

**Interfaces:**
- Consumes: `layoutInvitationCard`, `CARD`, `CardBlock` (Task 2/3); `qrSvgMarkup`, `QrCode` (`qr-svg.ts`).
- Produces:
  - `loadImage(src: string, crossOrigin?: "anonymous"): Promise<HTMLImageElement>`.
  - `renderInvitationCard(options: { qr: QrCode; blocks: CardBlock[]; color: string; background: string; displayFont: string; bodyFont: string; leftSrc?: string; rightSrc?: string }): Promise<Blob>` - `displayFont`/`bodyFont` sind CSS-Font-Familien (aus `getComputedStyle`), die Größe setzt der Renderer pro Item.

- [ ] **Step 1:** `loadImage` verschieben; `ShareQrCode` nutzt es (QR-PNG unverändert).
- [ ] **Step 2:** `renderInvitationCard` implementieren: Schriften per `document.fonts.load` vorladen (Fehler ignorieren, wie `renderPng`); Messfunktion über `context.measureText` mit gesetzter Schrift pro Rolle (`title` = Display-Schrift fett, `fact` = Fließtext fett, `wording` = Fließtext normal, `small` = Fließtext 600 mit Deckkraft 0.75); Hintergrund füllen; Randgrafiken in Kartenhöhe skaliert, am Außenrand verankert, auf `CARD.side + CARD.padding / 2` Breite beschnitten (wie `object-cover` mit `object-[left_bottom]` auf der Event-Seite), über `loadImage(src, "anonymous")`. **Lädt eine Grafik nicht, wird sie weggelassen (try/catch), die Karte wird trotzdem fertig.** QR über `qrSvgMarkup(qr, { pixels: size, color, background })`.
- [ ] **Step 3:** `npx tsc --noEmit`, `npm run lint`, `npm test` → ohne Fehler. (Sichtprüfung folgt in Task 5.)

### Task 5: Dialog, Knopf im QR-Fenster, Texte, Sichtprüfung

**Files:**
- Create: `src/components/InvitationCardDialog.tsx`
- Modify: `src/components/ShareQrCode.tsx` (optionaler Prop `card`, dritter Knopf)
- Modify: `src/components/Footer.tsx` (übergibt `card` nur bei `isOwner && !readOnly`)
- Modify: `messages/de.json`, `messages/en.json`, `messages/ru.json` (Namespace `event`)

**Interfaces:**
- Consumes: alles aus Task 1-4; bestehend `Modal`, `Button`, `ShareDialog`, `qrColors`, `qrShareMethod`, `QR_BLOB_REVOKE_MS`, `buildShareText`.
- Produces:
  - `type InvitationCardInput = { eventId: string; facts: InvitationFacts; leftSrc?: string; rightSrc?: string; badgeHidden: boolean }`.
  - `ShareQrCode` Prop `card?: InvitationCardInput`.
  - `<InvitationCardDialog qr={QrCode} slug={string} card={InvitationCardInput} onCloseAction={() => void} />`.
  - `invitationCardFileName(slug: string): string` in `invitation-card.ts` → `` `gastzilla-einladung-${slug}.png` `` (mit Test in `invitation-card.test.ts`).

Neue Schlüssel (`event`):

| Schlüssel | de | en | ru |
|---|---|---|---|
| `invitationCardCreate` | Einladungskarte erstellen | Create invitation card | Создать открытку-приглашение |
| `invitationCardTitle` | Einladungskarte | Invitation card | Открытка-приглашение |
| `invitationCardHint` | Nur für dich sichtbar. Passe die Texte an, z. B. „Liebe Oma,“ - und speichere oder teile die Karte. | Only you can see this. Tweak the wording - say, "Dear Grandma," - then save or share the card. | Видно только вам. Измените текст - например, «Дорогая бабушка,» - и сохраните или отправьте открытку. |
| `invitationCardQrLine` | QR-Code zur Event-Seite | QR code to the event page | QR-код на страницу мероприятия |
| `invitationCardPreview` | Vorschau der Einladungskarte | Invitation card preview | Предпросмотр открытки |

Wiederverwenden: `qrDownload`, `teilen`, `zurucksetzen`, `schliessen`, `qrDownloadFailed`, `qrShareFailed`, `wordingEdit` und die Zeilennamen.

- [ ] **Step 1: Failing test** `invitationCardFileName("sommerfest") === "gastzilla-einladung-sommerfest.png"` → FAIL, implementieren → PASS.
- [ ] **Step 2:** Texte in alle drei `messages/*.json`; `npx vitest run src/i18n/messages.test.ts src/no-long-dash.test.ts` → PASS.
- [ ] **Step 3:** `InvitationCardDialog`: Überschrift mit `ref` (liefert Farben und Display-Schrift wie in `ShareQrCode.buildPng`), Hinweis, `WordingLinesEditor` mit `invitationCardLines` (QR-Zeile als `custom` mit kleinem QR-Icon + `invitationCardQrLine`), `useStoredWording(cardWordingStorageKey(eventId), cardWordingDefaults(locale), CARD_WORDING_MAX_LENGTH)`. Vorschau: `<img alt={t("invitationCardPreview")}>` des PNG, 300 ms nach der letzten Änderung neu gerendert, alte Blob-URL freigeben, während des ersten Renderns ein Platzhalter in Kartenproportion (kein Layout-Sprung). Knöpfe Zurücksetzen / Schließen / Teilen / Als Bild speichern (primär) mit Doppelklick-Sperre und Fehlermeldung wie `ShareQrCode.run`; Teilen über `qrShareMethod` mit `buildShareText(title, locale)` + Link, Fallback `ShareDialog`. `madeWith`: `badgeHidden ? null : "Made with GASTZILLA"`.
- [ ] **Step 4:** `ShareQrCode`: wenn `card` gesetzt, dritter Knopf `invitationCardCreate` in der Knopfreihe; Klick schließt das QR-Fenster und öffnet `InvitationCardDialog`. `Footer`: `card` nur bei `isOwner && !readOnly` (Fakten wie beim `InvitationTextButton`, `leftSrc/rightSrc` aus `config.assets.plantsLeft/plantsRight`, `badgeHidden`).
- [ ] **Step 5:** `npx tsc --noEmit`, `npm run lint`, `npm test` → ohne Fehler.
- [ ] **Step 6: Sichtprüfung** im Dev-Server (`preview_start` aus `.claude/launch.json`; danach wieder stoppen), als Gastgeber und als Gast:
  - Gast: QR-Fenster ohne dritten Knopf. Gastgeber: Knopf da; ist das Event vorbei, nicht.
  - Karten in mindestens einem hellen Design, einem dunklen Design und "schwarz" (ohne Grafiken): Text nie in den Grafiken, Kontrast ok.
  - Alle Felder auf Maximallänge + langer Titel: alles lesbar, nichts abgeschnitten (außer Titel-"…").
  - Passwortgeschütztes Event: kein Passwort auf der Karte.
  - QR auf der gespeicherten Karte mit dem Handy vom Bildschirm scannbar.
  - Werte in `CARD` (Seitenstreifen, Schriftgrößen, QR-Größe) bei Bedarf anpassen, dann Tests erneut laufen lassen.
  - Screenshots der Karten dem Nutzer zeigen.
