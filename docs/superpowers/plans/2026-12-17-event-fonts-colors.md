# Schriften & Farben für bezahlte Events - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bezahlte Events bekommen eigene Schriften, Schriftgrößen, Haupt- und Textfarbe; die Owner-Einstellungen werden in drei Icons/Dialoge (Designs, Schriften & Farben, Einstellungen) aufgeteilt; Fredoka wird seitenweit durch M PLUS Rounded 1c ersetzt.

**Architecture:** Eine JSON-Spalte `events.style`, validiert in `src/lib/event-style.ts`, gesetzt über die bestehende `PATCH /api/events/[eventId]` (nur `plan === "paid"`). Die Event-Seite legt einen inneren Wrapper `[data-event-style]` um ihren Inhalt und setzt dort CSS-Variablen; Dialoge portalieren nach `[data-theme-root]` und bleiben deshalb im Design-Standard. Schriften via `next/font/google` (selbst ausgeliefert).

**Tech Stack:** Next.js 16 (App Router, vorher `node_modules/next/dist/docs/` zu next/font lesen - AGENTS.md), React 19, Tailwind v4, next-intl, Drizzle + Supabase Postgres, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-event-fonts-colors-design.md`

## Global Constraints

- **Keine Commits, kein Push** - der Nutzer committet selbst. Alle "Commit"-Schritte entfallen.
- Nur `-` als Strich in allen Texten und Sprachen (Test `src/no-long-dash.test.ts`), auch in Code-Kommentaren und Messages.
- Alle Texte in de/en/ru; en/ru nativ formulieren, nicht aus dem Deutschen übersetzen (Rechtstexte ausgenommen).
- Rechtstext-Änderungen in allen drei Sprachen gleichzeitig, Version hochzählen, `legal-parity.test.ts` muss grün bleiben.
- Öffentliche Texte (Hilfe, FAQ, llms.txt, Vergleich, structured data): Skill `optimizing-seo-aeo-geo` laden.
- Schriften nur mit `latin` + `cyrillic` Subset, alle OFL, nur über `next/font/google` (keine Laufzeit-Verbindung zu Google).
- Größenfaktoren: `s` 0.9, `m` 1, `l` 1.15, `xl` 1.3.
- Kontrast-Schwellen: Hauptfarbe 3:1 gegen `--bg-mid` UND `--surface-solid`; Textfarbe 4.5:1 gegen `--surface-solid`.
- Farbformat gespeichert: `#rrggbb` (klein), Regex `^#[0-9a-f]{6}$`.
- Style wirkt nur auf der Event-Seite selbst, nie in Dialogen, Einladungskarte, QR, OG-Bild, Mails.
- Selbst gestartete Dev-Server nach dem Prüfen wieder stoppen.
- APIs token-fähig lassen (geplante Mobile-App nutzt dieselben Endpunkte).

## Review Focus

1. Kostenloses Event schickt `style` per API → 403, nichts gespeichert (Task 2).
2. Kaputte Eingaben (`"red"`, `"#FFF"`, unbekannte Schrift, Zusatzschlüssel) → 400 (Task 1).
3. Erstattung macht Event wieder `free` → gespeicherter Style wird nicht mehr angewendet (Task 4).
4. "Sehr groß" + langer Titel auf 375 px → kein horizontales Überlaufen (Task 4, visuell).
5. Farbkreis per Touch ziehen scrollt die Seite nicht (`touch-action: none`) und Tastatur bedient ihn (Task 6).

---

### Task 1: `event-style` Kernmodul

**Files:**
- Create: `src/lib/event-style.ts`
- Test: `src/lib/event-style.test.ts`

**Interfaces:**
- Produces:
  - `FONT_KEYS = ["mplus","nunito","comfortaa","rubik","montserrat","oswald","playfair","cormorant","caveat","pacifico","greatvibes","amatic"] as const`, `type FontKey`
  - `FONT_LABELS: Record<FontKey, string>` ("M PLUS Rounded 1c", "Nunito", "Comfortaa", "Rubik", "Montserrat", "Oswald", "Playfair Display", "Cormorant Garamond", "Caveat", "Pacifico", "Great Vibes", "Amatic SC")
  - `fontCssVar(key: FontKey): string` → `"--font-<key>"`
  - `SIZE_KEYS = ["s","m","l","xl"] as const`, `type SizeKey`, `SIZE_SCALE: Record<SizeKey, number>`
  - `type EventStyle = { headingFont?: FontKey; headingSize?: SizeKey; bodyFont?: FontKey; bodySize?: SizeKey; accentColor?: string; textColor?: string }`
  - `validateEventStyle(raw: unknown): ValidationResult<EventStyle>` (gleicher Result-Typ wie die übrigen Validatoren in `src/lib/validation.ts`; Fehler `err("invalidEventStyle")`)
  - `styleToCssVars(style: EventStyle): Record<string, string>` - nur gesetzte Felder: `--event-heading-font: var(--font-<key>)`, `--event-body-font`, `--heading-scale`, `--body-scale`, `--leaf-dark`, `--ink`, `--muted: color-mix(in srgb, <textColor> 78%, var(--surface-solid))`
  - `withoutColors(style: EventStyle): EventStyle`
  - `contrastRatio(a: string, b: string): number` (WCAG 2.x relative luminance)
  - `isReadableAccent(color: string, bgMid: string, surface: string): boolean` (≥ 3 gegen beide)
  - `isReadableText(color: string, surface: string): boolean` (≥ 4.5)
  - `hsvToHex(h: number, s: number, v: number): string`, `hexToHsv(hex: string): { h: number; s: number; v: number }` (h 0-360, s/v 0-1)

- [ ] **Step 1: Failing tests** in `src/lib/event-style.test.ts`:
  - `validateEventStyle({})` → ok `{}`; `validateEventStyle({ headingFont: "playfair", bodySize: "xl", accentColor: "#1F5A34" })` → ok mit `accentColor: "#1f5a34"` (normalisiert klein).
  - nicht ok für: `null`, `[]`, `{ headingFont: "comic" }`, `{ headingSize: "xxl" }`, `{ accentColor: "red" }`, `{ accentColor: "#fff" }`, `{ textColor: "#12345g" }`, `{ foo: 1 }`.
  - `styleToCssVars({ headingFont: "caveat", headingSize: "l", textColor: "#112233" })` equals `{ "--event-heading-font": "var(--font-caveat)", "--heading-scale": "1.15", "--ink": "#112233", "--muted": "color-mix(in srgb, #112233 78%, var(--surface-solid))" }`.
  - `withoutColors({ bodyFont: "caveat", accentColor: "#123456", textColor: "#654321" })` equals `{ bodyFont: "caveat" }`.
  - `contrastRatio("#000000","#ffffff")` ≈ 21 (toBeCloseTo 1 Stelle), `("#ffffff","#ffffff")` = 1, `("#777777","#ffffff")` ≈ 4.48 (toBeCloseTo 2).
  - `isReadableText("#777777","#ffffff")` false, `("#595959","#ffffff")` true; `isReadableAccent("#c9f7fb","#1a0d2e","#2a1648")` true (Disco-Standard), `("#000000","#1a0d2e","#2a1648")` false.
  - `hsvToHex(0,1,1)` = `"#ff0000"`, `hsvToHex(120,1,0.5)` = `"#008000"`, `hsvToHex(0,0,1)` = `"#ffffff"`; Rundreise `hsvToHex(...Object.values(hexToHsv("#1f5a34")))` = `"#1f5a34"`.
- [ ] **Step 2:** `npx vitest run src/lib/event-style.test.ts` → FAIL (Modul fehlt).
- [ ] **Step 3:** Modul implementieren. `err("invalidEventStyle")`: Key in `src/i18n/errors.ts` und `messages/{de,en,ru}.json` (gleicher Ort wie `themeLocked`) anlegen; dabei gleich `styleLocked` mit anlegen (Task 2). de: "Die Gestaltung ist ungültig." / "Schriften und Farben gibt es nur bei einem freigeschalteten Event."
- [ ] **Step 4:** `npx vitest run src/lib/event-style.test.ts src/i18n` → PASS.

---

### Task 2: Datenbank, Repository, Service, API

**Files:**
- Create: `supabase/migrations/2026-12-17-event-style.sql`
- Modify: `src/db/schema.ts` (Spalte bei `badgeHidden`), `src/services/event-service.ts:192-404` (`updateEventForOwner`), `src/app/api/events/[eventId]/route.ts` (nur Kommentar)
- Test: `src/services/event-service.test.ts`

**Interfaces:**
- Consumes: `validateEventStyle`, `withoutColors`, `EventStyle` (Task 1)
- Produces: `events.style: jsonb` → `EventRow.style: EventStyle`; PATCH-Body-Feld `style` (ganzes Objekt, ersetzt das gespeicherte)

- [ ] **Step 1: Failing tests** in `event-service.test.ts` (bestehende Mocks nutzen; `getEventPlanInfo` liefert `plan` steuerbar, `getEventStyle` neu mocken):
  - `update({ style: { headingFont: "playfair" } })` bei `plan: "free"` → `{ ok: false, status: 403, error: err("styleLocked") }`, `updateEvent` nicht aufgerufen.
  - bei `plan: "paid"` → ok, `updateEvent` mit `{ style: { headingFont: "playfair" } }`.
  - fremder Owner → 404.
  - `update({ style: { accentColor: "red" } })` → 400 `err("invalidEventStyle")`.
  - Theme-Wechsel (`getEventTheme` → "natur", Body `theme: "weiss"`) bei gespeichertem Style `{ bodyFont: "caveat", accentColor: "#123456" }` → `updateEvent` bekommt `style: { bodyFont: "caveat" }`. Theme unverändert → `style` nicht im Update.
  - `update({ theme: "weiss", style: { accentColor: "#123456" } })` bei `plan: "paid"` → `updateEvent` bekommt `style: { accentColor: "#123456" }` (kommen Theme und Style im selben Request, gilt der mitgeschickte Style).
- [ ] **Step 2:** `npx vitest run src/services/event-service.test.ts` → FAIL.
- [ ] **Step 3:** Migration: `alter table public.events add column style jsonb not null default '{}'::jsonb;` plus Kopfkommentar im Stil der anderen Migrationen ("REIHENFOLGE: vor dem Deploy"). Schema: `style: jsonb("style").$type<EventStyle>().notNull().default({})`. Repository: `getEventStyle(id: string, ownerId: string): Promise<EventStyle | undefined>` in `src/repositories/event-repository.ts`. Service: neuer Zweig `key === "style"` in der Schleife; Plan-Prüfung über `getEventPlanInfo`; Reset bei echtem Theme-Wechsel im bestehenden Theme-Block; `hasAnyUpdate` erweitern.
- [ ] **Step 4:** Tests → PASS. Migration **nicht** selbst gegen die Produktiv-DB ausführen: in der Abschlussmeldung nennen, dass sie vor dem Deploy laufen muss (oder den Nutzer fragen, ob sie per Supabase-MCP angewendet werden soll).

---

### Task 3: Schriften einbinden, Fredoka ersetzen

**Files:**
- Create: `src/lib/event-fonts.ts`
- Modify: `src/components/HtmlShell.tsx:2-17,33`, `src/app/globals.css:131-137`
- Test: `src/lib/event-fonts.test.ts`

**Interfaces:**
- Consumes: `FONT_KEYS`, `fontCssVar` (Task 1)
- Produces: `EVENT_FONT_VARIABLES: string` (alle `.variable`-Klassen der 10 Event-Schriften, für den Wrapper in Task 4); globale Variablen `--font-mplus`, `--font-nunito`; Tailwind-Tokens `--font-display: var(--event-heading-font, var(--font-mplus))`, `--font-sans: var(--event-body-font, var(--font-nunito))`

- [ ] **Step 1:** next/font-Doku in `node_modules/next/dist/docs/` lesen (Variablen, `preload`, `subsets`, `weight`).
- [ ] **Step 2: Failing test** `event-fonts.test.ts`: für jeden `FONT_KEY` existiert in `font-data.json` (`node_modules/next/dist/compiled/@next/font/dist/google/font-data.json`) der Font mit Subset `cyrillic` (Mapping Key → Google-Name aus `FONT_LABELS`). Schützt gegen spätere Austausche ohne Kyrillisch.
- [ ] **Step 3:** `HtmlShell`: Fredoka → `M_PLUS_Rounded_1c({ variable: "--font-mplus", subsets: ["latin","cyrillic"], weight: [...] })`; Nunito bekommt `subsets: ["latin","cyrillic"]`. `event-fonts.ts`: die 10 übrigen mit `variable: "--font-<key>"`, `subsets: ["latin","cyrillic"]`, `preload: false`, `display: "swap"`. `globals.css` `@theme inline`: die zwei Tokens wie oben, Kommentar anpassen.
  Gewichte: M PLUS Rounded 1c hat 100/300/400/500/700/800/900 - `font-semibold` (600) muss auf ein geladenes Gewicht fallen; 500 und 700 laden und im Browser vergleichen, welches Fredoka 600 näher kommt.
- [ ] **Step 4:** `npx vitest run src/lib/event-fonts.test.ts` → PASS; `npm run build` → erfolgreich.
- [ ] **Step 5: Visuell** (Dev-Server über preview_start): Startseite, `/designs/...`, eine Event-Seite in de und ru - Überschriften rund, kyrillische Überschriften ohne Ersatzschrift. Screenshot. Netzwerk: keine Requests an `fonts.googleapis.com`/`fonts.gstatic.com`.

---

### Task 4: Style auf der Event-Seite anwenden

**Files:**
- Modify: `src/services/event-view-service.ts` (View-Feld `style`), `src/app/event/[slug]/page.tsx:63-140`, `src/components/Hero.tsx:62,71`, `src/app/globals.css` (neuer Block nach `.made-with-badge`)
- Test: `src/services/event-view-service.test.ts`

**Interfaces:**
- Consumes: `styleToCssVars`, `EventStyle` (Task 1), `EVENT_FONT_VARIABLES` (Task 3), `EventRow.style` (Task 2)
- Produces: `view.style: EventStyle` (`{}` wenn `plan !== "paid"`; auch im JSON für `GET /api/events/by-slug/[slug]`); DOM-Wrapper `<div data-event-style className={`${EVENT_FONT_VARIABLES} font-sans text-ink`} style={styleToCssVars(view.style)}>`

- [ ] **Step 1: Failing tests** in `event-view-service.test.ts`: Event `plan: "paid"`, `style: { bodyFont: "caveat" }` → `view.style` gleich; `plan: "free"` mit gespeichertem Style → `view.style` `{}`.
- [ ] **Step 2:** FAIL → implementieren → PASS.
- [ ] **Step 3:** Wrapper in `page.tsx` um Header, main und Footer (ParallaxSideGraphics darf drin bleiben). CSS-Block in `globals.css`:
  - `[data-event-style] { --text-scale: var(--body-scale, 1); }`
  - `[data-event-style] .font-display { --text-scale: var(--heading-scale, 1); }`
  - `[data-event-style] * { --text-xs: calc(0.75rem * var(--text-scale)); ... --text-7xl: calc(4.5rem * var(--text-scale)); }` (Basiswerte = Tailwind-v4-Defaults für xs, sm, base, lg, xl, 2xl, 3xl, 4xl, 5xl, 6xl, 7xl; vorher im gebauten CSS prüfen, dass die Utilities `var(--text-*)` referenzieren).
  - Hero-Titel: `text-[calc(clamp(1.5rem,9vw,3rem)*var(--heading-scale,1))]`, plus `break-words hyphens-auto`.
- [ ] **Step 4: Visuell** mit einem Test-Event, Style per SQL/Supabase-MCP auf ein bezahltes Test-Event des Owner-Testkontos gesetzt (nur Testdaten): Caveat-Text, Playfair-Überschrift "xl", Akzent `#c2185b`, Text `#1a237e`. Prüfen: Überschriften, Badge und Fließtext gefärbt; ein geöffneter Dialog (z. B. Zusage) bleibt im Design-Standard; 375 px Breite mit "xl" und langem Titel ohne horizontales Scrollen (`document.documentElement.scrollWidth <= innerWidth`). Screenshot.

---

### Task 5: Owner-Toolbar, Design-Dialog, Einstellungs-Dialog

**Files:**
- Create: `src/components/EventOwnerToolbar.tsx`, `src/components/DesignGrid.tsx`, `src/components/DesignDialog.tsx`
- Modify: `src/components/EventDialog.tsx` (Design-Gitter → `DesignGrid`; im `settings`-Modus kein Gitter, dafür Logo-Button), `src/components/Header.tsx:52-64`, `src/components/EditIcons.tsx` (Icons `PaletteIcon`, `TypeIcon`)
- Delete: `src/components/ThemeEditButton.tsx`

**Interfaces:**
- Consumes: bestehende `UnlockDialog` (kinds `theme`, `no_badge`), `PATCH /api/events/[eventId]` (`{ theme }`)
- Produces:
  - `DesignGrid({ selected: ThemeKey; unlockedThemes: ThemeKey[]; originalTheme?: ThemeKey; disabled: boolean; onPickAction(key: ThemeKey): void; onLockedAction(key: ThemeKey): void })` - das heutige Kartengitter unverändert im Aussehen
  - `EventOwnerToolbar` - gleiche Props wie heute `ThemeEditButton` plus `plan: EventPlan` und `style: EventStyle`; drei Buttons untereinander (`flex flex-col gap-2`), Position wie das alte Zahnrad (`absolute bottom-2 left-full ml-3`)
  - `DesignDialog({ eventId, theme, unlockedThemes, badgeHidden, unlock, onCloseAction })`

- [ ] **Step 1:** `DesignGrid` aus `EventDialog` herauslösen; Create-Modus nutzt es weiter (Verhalten unverändert). `npx vitest run` → bestehende Tests grün.
- [ ] **Step 2:** `DesignDialog`: Klick auf freies Design → `PATCH { theme }` → `router.refresh()`; Dialog bleibt offen, Karten während des Speicherns `disabled`, Fehler als `role="alert"`. Gesperrt → `UnlockDialog kind="theme"` mit `eventId` (wie heute in settings), nach Freischalten Design direkt speichern.
- [ ] **Step 3:** `EventDialog mode="settings"`: Design-Gitter entfernen, `theme` nicht mehr senden. Neuer Block "Ohne Made with GASTZILLA-Logo": `badgeHidden` false → Outline-Button mit Preis (`formatPrice(PRODUCTS.no_badge.priceCents, locale)`) öffnet `UnlockDialog kind="no_badge"`; true → deaktivierter Text "Logo entfernt" mit Häkchen.
- [ ] **Step 4:** `EventOwnerToolbar` in `Header` statt `ThemeEditButton`; drittes Icon öffnet zunächst einen Platzhalter, bis Task 6 steht (oder Task 6 direkt anschließen). `aria-label`/`title` aus Messages (Task 7 liefert Texte; bis dahin Keys schon anlegen).
- [ ] **Step 5: Visuell:** drei Icons neben dem Logo auf Desktop und 375 px (ragen nicht aus dem Bild), Design per Klick gewechselt ohne Bestätigen, gesperrtes Design öffnet Kauf, Einstellungen speichern wie bisher, Logo-Button öffnet Kauf bzw. zeigt "Logo entfernt". `npm run lint` sauber.

---

### Task 6: StyleDialog mit Farbkreis

**Files:**
- Create: `src/components/StyleDialog.tsx`, `src/components/ColorWheel.tsx`
- Modify: `src/components/EventOwnerToolbar.tsx` (zweites Icon öffnet `StyleDialog`)

**Interfaces:**
- Consumes: `FONT_KEYS`, `FONT_LABELS`, `SIZE_KEYS`, `styleToCssVars`, `isReadableAccent`, `isReadableText`, `hsvToHex`, `hexToHsv` (Task 1); `UnlockDialog kind="event"`
- Produces:
  - `ColorWheel({ value: string; onChangeAction(hex: string): void; onCommitAction(hex: string): void; label: string })` - Kreis `conic-gradient` (Farbton, Winkel) + `radial-gradient` (Mitte weiß → Rand gesättigt, Radius = Sättigung), Helligkeitsregler darunter (`<input type="range">`, V 0-1). Punkt per Pointer Events mit `setPointerCapture`, `touch-action: none`. Tastatur: Punkt ist `role="slider"`-artig fokussierbar, Pfeil links/rechts = Farbton ±5°, hoch/runter = Sättigung ±0.05; `onCommitAction` bei `pointerup` und nach Tastatureingabe (debounced). Keine Zahlen sichtbar.
  - `StyleDialog({ eventId, plan, style, unlock, badgeHidden, onCloseAction })`

- [ ] **Step 1:** `ColorWheel` bauen; im Browser prüfen: Maus-Drag, Touch-Drag (mobile Viewport) ohne Seitenscroll, Tastatur, Punkt sitzt nach Öffnen an der Position der aktuellen Farbe.
- [ ] **Step 2:** `StyleDialog`, bezahlt: vier `<select>` (Schrift Überschrift/Text mit Optionen `FONT_LABELS`, jede `<option style={{ fontFamily: var(--font-<key>) }}>`; Größen Klein/Normal/Groß/Sehr groß) + zwei Farbfelder (Button mit Farbfläche → Popover mit `ColorWheel`) + "Zurücksetzen" (je Farbe und gesamt). Jede Änderung: CSS-Variablen sofort per JS auf `document.querySelector("[data-event-style]")` setzen (Vorschau), `PATCH { style }` debounced 400 ms bzw. bei `onCommitAction`, danach `router.refresh()`. Startwert der Farbfelder ohne gespeicherte Farbe: `getComputedStyle` des Wrappers (`--leaf-dark`, `--ink`).
- [ ] **Step 3:** Warnung: Hintergrundwerte per `getComputedStyle(wrapper)` (`--bg-mid`, `--surface-solid`, ggf. `rgba`/Fallback → in Hex umrechnen); unter dem Farbfeld `t("hardToRead")` mit `role="status"`, wenn `isReadableAccent`/`isReadableText` false.
- [ ] **Step 4:** Kostenlos: dieselben Regler mit `disabled` + Schloss, darüber Hinweis + Button "Event freischalten" → `UnlockDialog kind="event" eventId`. Fehler-Fall 403 vom Server → Fehlermeldung anzeigen.
- [ ] **Step 5: Visuell:** bezahltes Test-Event - jede Schrift einmal, "Sehr groß", Farbe ziehen (Live-Vorschau, nach Loslassen gespeichert, Reload zeigt sie), schwarze Textfarbe auf Disco zeigt Warnung, Design wechseln setzt Farben zurück (Schriften bleiben); kostenloses Event zeigt Upsell. Screenshots; `npm run lint`.

---

### Task 7: Texte (UI + öffentliche Seiten)

**Files:**
- Modify: `messages/de.json`, `messages/en.json`, `messages/ru.json`, `src/lib/products.ts:17`, öffentliche Texte gemäß SEO-Skill (`src/lib/help-topics-{de,en,ru}.ts`, `src/lib/faq.ts`, `src/app/llms.txt/route.ts`, `src/lib/comparison.ts`, `src/lib/structured-data.ts`, `src/lib/designs.ts` - jeweils nur wo Vorteile des bezahlten Events aufgezählt sind)

**Interfaces:**
- Produces: Message-Keys (Namespace `eventDialog` bzw. `event`): `designsIcon`, `styleIcon`, `settingsIcon`, `styleTitle`, `headingFont`, `headingSize`, `bodyFont`, `bodySize`, `sizeS`, `sizeM`, `sizeL`, `sizeXl`, `accentColor`, `textColor`, `resetColors`, `resetAll`, `hardToRead`, `styleUpsell`, `noBadgeButton`, `badgeRemoved`, `schriftenUndFarben`; `PAID_EVENT_FEATURE_KEYS` += `"schriftenUndFarben"`.

- [ ] **Step 1:** Skill `optimizing-seo-aeo-geo` laden.
- [ ] **Step 2:** Keys in allen drei Sprachen anlegen (en/ru nativ), Platzhalter-Texte aus Task 5/6 ersetzen; Feature in den öffentlichen Aufzählungen ergänzen.
- [ ] **Step 3:** `npx vitest run src/i18n src/no-long-dash.test.ts` und alle Tests der geänderten `src/lib`-Dateien → PASS.

---

### Task 8: Rechtstexte

**Files:**
- Modify: `src/components/legal/Terms{De,En,Ru}.tsx` (Absatz "kostenpflichtige Erweiterungen", Aufzählung der Event-Freischaltung), `src/components/legal/Privacy{De,En,Ru}.tsx` (Abschnitt 14 "Schriftarten"), `src/lib/legal-info.ts:41-42`

- [ ] **Step 1:** AGB: "eigene Schriften und Farben" in die Klammer der Event-Freischaltung (alle drei Sprachen). Datenschutz Abschnitt 14: alle 12 Schriften nennen (statt "Nunito, Fredoka"), Aussage "lokal eingebunden, keine Verbindung zu Google" bleibt.
- [ ] **Step 2:** `TERMS_VERSION` und `PRIVACY_VERSION` → `"2026-12-17"`. Prüfen, was ein TERMS-Bump für bestehende Nutzer auslöst (Re-Consent-Mechanismus), und das in der Abschlussmeldung nennen; die §12-Mail bleibt manuell.
- [ ] **Step 3:** `npx vitest run src/components/legal src/app/auth src/no-long-dash.test.ts` → PASS.

---

### Task 9: Gesamtprüfung

- [ ] **Step 1:** `npm test` → alle grün; `npm run lint` → sauber; `npm run build` → erfolgreich.
- [ ] **Step 2:** Browser-Durchgang aus Spec-Abschnitt "Tests" (alle drei Dialoge, Farbkreis Maus+Touch, "Sehr groß" 375 px, Disco + helles Design, russische Event-Seite mit jeder Schrift). Screenshots für den Nutzer.
- [ ] **Step 3:** Dev-Server stoppen. Abschlussmeldung: was erledigt ist, Migration vor Deploy, Rechtstext-Versionen, offene Punkte.
