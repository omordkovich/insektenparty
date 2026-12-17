# Schriften & Farben für bezahlte Events + geteilte Event-Einstellungen

Stand: 2026-12-17 · Status: Entwurf zur Freigabe (Builder-Check eingearbeitet)

## Warum

Bezahlte Events (2,99 €) sollen spürbar mehr bieten: Gastgeber können ihre
Event-Seite mit eigenen Schriften, Schriftgrößen und Farben persönlich
machen (z. B. die Farbe der Hochzeitsdeko treffen). Gleichzeitig ist der
heutige Einstellungsdialog (ein Zahnrad, alles in einem Formular mit
"Bestätigen") überladen; er wird in drei klar getrennte Bereiche
aufgeteilt, Designs lassen sich mit einem Klick wechseln.

Nebenbei: Die Überschriften-Schrift Fredoka hat keine kyrillischen
Zeichen - russische Überschriften fallen heute auf eine Ersatzschrift
zurück. Sie wird seitenweit ersetzt.

## Ziele

1. Drei übereinander liegende Owner-Icons neben dem Event-Logo statt des
   Zahnrads: **Designs**, **Schriften & Farben**, **Einstellungen**.
2. **Designs:** Klick auf eine Design-Karte übernimmt das Design sofort
   (speichert, Seite aktualisiert), ohne "Bestätigen"-Button. Gesperrte
   Designs öffnen wie bisher den `UnlockDialog` (kind `theme`).
3. **Schriften & Farben** (nur bezahlte Events):
   - Schriftart Überschrift (Dropdown, 12 Schriften)
   - Schriftgröße Überschrift (Dropdown: Klein / Normal / Groß / Sehr groß)
   - Schriftart Text (Dropdown, 12 Schriften)
   - Schriftgröße Text (Dropdown: Klein / Normal / Groß / Sehr groß)
   - Hauptfarbe (Farbfeld → Farbkreis) - färbt Überschriften und das
     "Made with GASTZILLA"-Badge (alles, was heute `--leaf-dark` nutzt)
   - Textfarbe (Farbfeld → Farbkreis) - färbt Fließtext (`--ink`)
   - "Zurücksetzen" pro Farbe bzw. für den ganzen Bereich → Standard des Designs
   - Änderungen gelten sofort und werden ohne Bestätigen gespeichert.
4. **Einstellungen:** Sprache, Passwortgeschützt, Teilnehmerzahl begrenzen,
   Eigene Fragen an deine Gäste (wie bisher, mit "Speichern"-Button, weil
   Passwort/Limit validiert werden) **plus** Button "Ohne Made with
   GASTZILLA-Logo".
5. Fredoka wird seitenweit durch **M PLUS Rounded 1c** ersetzt.

## Nicht-Ziele

- Kein Farb-/Schriftwechsel für Einladungskarte (PNG), QR-Code, OG-Bild
  oder E-Mails - die bleiben beim Design-Standard.
- Keine Farbwerte (Hex/RGB) in der Oberfläche anzeigen oder eintippen.
- Keine eigenen Schrift-Uploads, keine weiteren Farben (Buttons,
  Hintergrund, Akzente) - nur Haupt- und Textfarbe.
- Der Erstell-Dialog (`mode: "create"`) bekommt keine Schriften/Farben;
  er bleibt inhaltlich wie heute.
- Keine Änderung an Preisen oder am Stripe-Ablauf.

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es "funktioniert")

- Eine Event-Seite lädt Schriftdateien, die sie nicht benutzt, oder lädt
  Schriften von Google-Servern (DSGVO, Datenschutzerklärung Abschnitt 14).
- Ein kostenloses Event kann Schriften/Farben über die API setzen.
- Gewählte Größen sprengen das Layout auf dem Handy (Überschrift läuft aus
  dem Bild, Buttons brechen hässlich um).
- Unlesbare Farbe wird stillschweigend gespeichert, ohne dass der
  Gastgeber gewarnt wurde.

## Entscheidungen (vom Nutzer)

- Farbwahl über einen **Farbkreis mit frei beweglichem Punkt** (ähnlich
  Photoshop), Werte werden nicht angezeigt.
- Zu wenig Kontrast → **Warnung**, speichern bleibt möglich.
- Freie Farben statt vordefinierter Farben (Speicher ist kein Argument,
  beides ~gleich groß).
- Fredoka durch eine möglichst ähnliche, kommerziell freie Schrift mit
  Kyrillisch ersetzen.
- Designs-Buttons wirken direkt (kein Bestätigen).
- Schriften-Bereich ist bei kostenlosen Events öffenbar, schlägt aber den
  Kauf des Events vor.
- In den Einstellungen ein Button "Ohne Made with GASTZILLA-Logo".

## Ansätze (Speichern & Anwenden)

| Ansatz | Bewertung |
|---|---|
| **A: eine JSON-Spalte `style` an `events`, Server setzt CSS-Variablen als Inline-Style auf den Design-Wrapper** | **Gewählt.** Eine Migration, Design-CSS bleibt unangetastet, Badge/Überschriften/Dialoge folgen automatisch, weil sie schon an den Variablen hängen. |
| B: je eine Spalte pro Wert | Mehr Migrationen, kein Vorteil. |
| C: generierte CSS-Klasse pro Event | Bei freien Farben nicht sinnvoll machbar. |
| Vordefinierte Farben statt Farbkreis | Vom Nutzer verworfen: flexibler wichtiger als garantierte Lesbarkeit; Speicher gleich. |

## Design

### Datenmodell

Neue Spalte `events.style jsonb not null default '{}'` (Migration in
`supabase/migrations/2026-12-17-event-style.sql`, Drizzle-Schema in
`src/db/schema.ts`). Inhalt (alle Felder optional; fehlend = Standard des
Designs):

```ts
type EventStyle = {
  headingFont?: FontKey;      // z. B. "playfair"
  headingSize?: SizeKey;      // "s" | "m" | "l" | "xl"
  bodyFont?: FontKey;
  bodySize?: SizeKey;
  accentColor?: string;       // "#rrggbb" → --leaf-dark
  textColor?: string;         // "#rrggbb" → --ink
};
```

Neues Modul `src/lib/event-style.ts`: `FONT_KEYS`, `SIZE_KEYS`,
`validateEventStyle()` (unbekannte Schlüssel/Werte ablehnen, Farben nur
`^#[0-9a-f]{6}$`), `styleToCssVars(style)` und `contrastRatio()` /
`isReadable(color, themeKey)` (WCAG, Schwelle 4.5:1).

### Schriften (alle OFL, alle mit `latin` + `cyrillic` in next/font)

| Key | Schrift | Gruppe |
|---|---|---|
| `comfortaa` | Comfortaa | rund |
| `montserrat` | Montserrat | auffällig |
| `oswald` | Oswald | auffällig |
| `playfair` | Playfair Display | klassisch |
| `cormorant` | Cormorant Garamond | klassisch |
| `oranienbaum` | Oranienbaum | klassisch, düster |
| `caveat` | Caveat | Handschrift |
| `pacifico` | Pacifico | Handschrift |
| `lobster` | Lobster | Handschrift, Weihnachten |
| `greatvibes` | Great Vibes | Handschrift |
| `amatic` | Amatic SC | Handschrift |
| `wetpaint` | Rubik Wet Paint | Halloween |

M PLUS Rounded 1c und Nunito stehen nicht in der Liste: Sie sind schon
"Wie im Design". Rubik flog raus, weil es Montserrat zu ähnlich sah.

Kyrillisch-Unterstützung geprüft in
`node_modules/next/dist/compiled/@next/font/dist/google/font-data.json`.

Einbindung: `next/font/google` (lädt zur Build-Zeit herunter und liefert
selbst aus - keine Google-Verbindung zur Laufzeit). M PLUS Rounded 1c und
Nunito in `HtmlShell` (seitenweit), die 12 wählbaren in einem eigenen Modul
(`src/lib/event-fonts.ts`), das nur vom Event-Layout benutzt wird, mit
`preload: false`. Der Browser lädt eine Schriftdatei erst, wenn Text sie
tatsächlich nutzt.

Fredoka-Ersatz: `--font-fredoka` → `--font-mplus` in `HtmlShell` und
`globals.css`. Fredoka wird überall mit `font-semibold` (600) benutzt;
M PLUS Rounded 1c hat 500/700/800 → Gewichte so wählen, dass es optisch
Fredoka 600 entspricht (vermutlich 700), visuell auf Start-, Design- und
Event-Seite in de/en/ru prüfen.

### Anwenden auf der Event-Seite

**Geltungsbereich (Nutzerentscheidung): nur die Event-Seite selbst.**
Alle Fenster (Kauf-, Rechts-, Cookie-, Gäste- und Owner-Dialoge) bleiben
im Design-Standard. Darum kommen die Variablen **nicht** auf
`[data-theme-root]` (dorthin portalieren die Dialoge), sondern auf einen
inneren Wrapper `<div data-event-style style={styleToCssVars(style)}>`
um den Seiteninhalt (Header, Hero, Abschnitte, Footer mit Badge) in
`src/app/event/[slug]/page.tsx` bzw. dem gemeinsamen Event-Layout-Teil.
Die Größen-Overrides (siehe unten) gelten entsprechend unter
`[data-event-style]`, nicht unter `[data-theme-root]`. Auch die
Live-Vorschau des StyleDialogs setzt die Variablen auf diesen Wrapper.

Gesetzte Variablen:

- `--leaf-dark` ← `accentColor`
- `--ink` ← `textColor`
- `--font-display` ← Variable der Überschrift-Schrift
- `--font-sans` ← Variable der Text-Schrift
- `--heading-scale` / `--body-scale` ← 0.9 / 1 / 1.15 / 1.3

Achtung Größen: Tailwind-Textklassen sind `rem`-basiert (relativ zu
`<html>`), Wrapper-`font-size` wirkt also nicht. Lösung: Die
Tailwind-Variablen `--text-xs … --text-7xl` in `[data-event-style] *`
neu definieren als `calc(<Originalwert> * var(--text-scale))`, mit
`--text-scale: var(--body-scale)` auf dem Wrapper und
`[data-event-style] .font-display { --text-scale: var(--heading-scale) }`. (Auf `*`, weil
`var()` in einer Custom Property dort aufgelöst wird, wo sie deklariert
ist.) Zeilenhöhen (`--text-*--line-height`) sind relativ und skalieren mit.

Portalierte Dialoge liegen außerhalb von `[data-event-style]` und
bleiben damit bewusst im Design-Standard.

### Owner-Icons

`ThemeEditButton` wird zu `EventOwnerToolbar`: drei runde Icon-Buttons
(`EDIT_ICON_BUTTON_CLASS`) untereinander, an der heutigen Zahnrad-Position
(rechts neben dem Logo, unten ausgerichtet). Icons: Palette/Pinsel
(Designs), "Aa" (Schriften & Farben), Zahnrad (Einstellungen). Jeder mit
`aria-label` + `title` in de/en/ru. Auf schmalen Handys prüfen, dass die
Spalte nicht über das Logo hinausragt.

Jedes Icon öffnet einen eigenen Dialog:

- `DesignDialog` - nur das Design-Kartengitter aus `EventDialog`
  (herausgelöst in eine wiederverwendbare `DesignGrid`-Komponente, die
  auch der Erstell-Dialog nutzt). Klick auf freigeschaltetes Design →
  `PATCH { theme }` → `router.refresh()` → Dialog bleibt offen, Auswahl
  springt um. Während des Speicherns Karten deaktiviert. Designwechsel
  setzt `accentColor`/`textColor` zurück (Schriften und Größen bleiben).
- `StyleDialog` - siehe unten.
- `EventSettingsDialog` - Sprache, Passwort, Teilnehmerlimit, eigene
  Fragen, "Speichern"/"Abbrechen", dazu der Logo-Button. Das ist
  `EventDialog mode="settings"` ohne Design-Gitter.

### StyleDialog

- **Bezahltes Event:** vier Dropdowns (`<select>`, jede Option in ihrer
  eigenen Schrift dargestellt, soweit der Browser das in `<option>` zeigt;
  sonst Vorschauzeile darunter) + zwei Farbfelder.
  Dropdown-Änderung → sofortige Vorschau (CSS-Variablen per JS auf
  `[data-event-style]` setzen) und `PATCH { style }` (debounced ~400 ms),
  danach `router.refresh()`.
- **Kostenloses Event:** Regler sichtbar, aber deaktiviert mit Schloss,
  darüber Hinweis "Schriften und Farben gibt es mit einem freigeschalteten
  Event" + Button "Event freischalten" → `UnlockDialog` (Event-Upgrade,
  wie beim gesperrten Design in den Einstellungen).
- **Farbkreis** (`ColorWheel`, eigene Komponente, keine Bibliothek):
  Farbkreis per CSS `conic-gradient` (Farbton) + `radial-gradient`
  (Mitte weiß → Rand gesättigt), darunter Helligkeitsregler. Frei
  verschiebbarer Punkt (Pointer Events, Maus + Touch), Tastatur:
  Pfeiltasten verschieben Punkt/Regler (Barrierefreiheit). Keine Werte
  sichtbar. Ziehen → Live-Vorschau, Loslassen → speichern.
  Öffnet als Popover unter dem Farbfeld.
- **Warnung:** Liegt der Kontrast der gewählten Farbe gegen den
  Hintergrund des Designs unter 4.5:1, steht unter dem Farbfeld "Schwer
  lesbar auf diesem Design". Speichern bleibt möglich. Hintergrund für die
  Prüfung: eine pro Design hinterlegte Referenzfarbe (`--surface-solid`
  bzw. die Farbe, auf der Fließtext tatsächlich steht).

### Logo-Button in den Einstellungen

- Badge noch sichtbar → Button "Ohne Made with GASTZILLA-Logo (0,99 €)"
  öffnet `UnlockDialog kind="no_badge"` (bestehender Kauf).
- Badge schon entfernt → deaktivierter Zustand "Logo entfernt ✓".
- Das X am Badge (`BadgeRemoveButton`) bleibt zusätzlich.

### Server

- `PATCH /api/events/[eventId]` akzeptiert zusätzlich `style`
  (vollständiges Objekt, ersetzt das gespeicherte). Prüfungen im
  Service: Owner, `plan === "paid"` (sonst Fehler, wie bei gesperrten
  Designs), `validateEventStyle`. Token-fähig wie die übrigen Felder
  (geplante App).
- Theme-Wechsel im selben Service setzt `accentColor`/`textColor` zurück.
- Event-View liefert `style` und `plan` an Layout und Toolbar.

### Texte (de/en/ru, en/ru nativ formuliert, nur "-" als Strich)

- Neue Message-Keys für Icons, Dialogtitel, Dropdown-Labels, Größen,
  Warnung, Upsell, Logo-Button.
- `PAID_EVENT_FEATURE_KEYS` += `"schriftenUndFarben"` → erscheint im
  Freischalt-Dialog und auf den Design-Seiten.
- Öffentliche Texte, die Vorteile des bezahlten Events aufzählen
  (Hilfe-Themen, FAQ, `llms.txt`, Vergleich, structured data): Feature
  ergänzen; dafür Skill `optimizing-seo-aeo-geo` laden.

### Rechtstexte (alle drei Sprachen, Version hochzählen, Paritätstest)

- **AGB** § 2-Absatz zählt die Inhalte der Event-Freischaltung auf →
  "eigene Schriften und Farben" ergänzen, `TERMS_VERSION` → `2026-12-17`.
- **Datenschutz** Abschnitt 14 nennt "Nunito, Fredoka" → Liste der
  Schriften aktualisieren (alle lokal eingebunden),
  `PRIVACY_VERSION` → `2026-12-17`.

### Tests

- `event-style.test.ts`: Validierung (unbekannte Fonts, kaputte Farben,
  Zusatzfelder), `styleToCssVars`, Kontrastberechnung (bekannte Paare).
- Service-Test: kostenloses Event darf `style` nicht setzen; Theme-Wechsel
  setzt Farben zurück.
- Bestehende Tests: `no-long-dash`, Rechtstext-Parität, Message-Parität.
- Visuell im Browser: alle drei Dialoge, Farbkreis mit Maus und Touch,
  "Sehr groß" auf 375 px Breite, ein dunkles (Disco) und ein helles Design,
  russische Event-Seite mit jeder Schrift.

## Nach dem Builder-Check entschieden (meine Calls, zum Gegenlesen)

- **Textfarbe** setzt `--ink` **und** `--muted` (der Großteil des
  Fließtexts nutzt `text-muted`, 149× vs. 20× `--ink`). `--muted` wird
  abgeleitet: `color-mix(in srgb, <textColor> 78%, <Design-Hintergrund>)`.
  Reset und Kontrastprüfung decken beide ab.
- **Überschrift-Größe** skaliert den Event-Titel (Hero:
  `clamp(...)`, `sm:text-6xl`, `md:text-7xl` → bekommen eine eigene
  Variable `--heading-scale`) und die Abschnittsüberschriften der
  Event-Seite. Dazu werden auch `--text-6xl`/`--text-7xl` und der
  `clamp` mit `calc(... * var(--heading-scale))` versehen.
- **Kontrast-Referenz:** Hauptfarbe (große Schrift, Badge, Logo) gegen
  Seitenhintergrund (`--bg-mid`) **und** Kartenfläche
  (`--surface-solid`), Schwelle 3:1 (WCAG große Schrift); Textfarbe gegen
  `--surface-solid`, Schwelle 4.5:1. Warnung, wenn eine Prüfung scheitert.
- **Erstattung:** Gespeicherter `style` bleibt in der DB, wird aber nur
  angewendet, wenn `plan === "paid"`. Kein Eingriff in den Refund-Pfad.

## Dem Builder überlassen

- Genaue Icons, Abstände und Popover-Position des Farbkreises.
- Debounce-Zeit, Ladezustände.
- Ob die Dropdown-Optionen ihre eigene Schrift zeigen oder eine
  Vorschauzeile darunter (je nach Browser-Unterstützung).
- Exakte Gewichtsabbildung Fredoka 600 → M PLUS Rounded 1c.
