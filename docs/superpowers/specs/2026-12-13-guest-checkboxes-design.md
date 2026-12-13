# Eigene Checkboxen für Gäste - Design

Stand: 2026-12-13 (kleine Änderung, kurzes Design)

## Wozu

Owner wollen pro Gast einen einfachen Ja/Nein-Status sehen, z. B. "Bereits bezahlt".
Sie legen dafür beim Erstellen eines Events (und später in den Einstellungen) eigene
Checkboxen an und benennen sie; Gäste haken sie beim Eintragen an oder lassen sie leer.
Gilt für jedes Event (kostenlos und bezahlt).

## Ziele / Nicht-Ziele

- Ziel: 0 bis 5 benannte Checkboxen pro Event, anlegen, umbenennen, entfernen.
- Ziel: Gäste setzen die Haken im Gästeformular, auch beim Bearbeiten.
- Ziel: In der Gästeliste heißt die Spalte "Nachricht" künftig "Information"
  (en "Information", ru "Информация"); ihr Symbol öffnet ein Info-Fenster mit Nachricht
  und allen Checkboxen samt Haken.
- Nicht-Ziel: andere Feldtypen (Text, Auswahl), mehr als 5 Checkboxen, Zähler am Symbol,
  Haken, die nur der Owner setzen darf.
- Anti-Ziel: Ein Haken landet nach Umbenennen/Entfernen bei der falschen Checkbox.

## Ansätze

- **A (gewählt): Liste am Event.** `events.guest_checkboxes` (jsonb, `[{ id, label }]`) +
  `guests.checked_boxes` (Kennungen der angehakten). Wird mit den übrigen
  Event-Einstellungen gespeichert, keine neue Tabelle.
- B: eigene Tabelle wie bei der Terminabstimmung. Sauberer getrennt, aber Tabelle,
  Zugriffsregeln, eigener Speicherweg und Tests mehr - für max. 5 kurze Texte nicht wert.
- (Verworfen vorher: nur eine Checkbox - der Owner will mehrere.)

## Entscheidungen des Owners (Nutzer)

- Jedes Event, beliebig viele -> höchstens 5.
- Die Checkboxen erscheinen in der Gästeliste nicht als eigene Symbole, sondern im
  Nachrichten-/Info-Fenster.
- Spalte "Nachricht" -> "Information".
- Ansatz A.

## Design (Calls von mir, korrigierbar)

**Daten**
- Migration `supabase/migrations/2026-12-13-add-guest-checkboxes.sql`:
  - `events.guest_checkboxes jsonb not null default '[]'` mit Check
    `jsonb_typeof = 'array' and jsonb_array_length <= 5`.
  - `guests.checked_boxes text[] not null default '{}'`.
  - Additiv: alter Code ignoriert beide Spalten.
- Drizzle-Schema entsprechend; `GuestDto.checkedBoxes: string[]`.
- Eintrag: `{ id: uuid, label: 1-60 Zeichen, getrimmt }`; Kennungen eindeutig. Der
  Browser erzeugt die Kennung (`crypto.randomUUID()`), der Server prüft Format,
  Eindeutigkeit, Anzahl und Länge. Umbenennen behält die Kennung.

**Server**
- Event erstellen (`POST /api/events`) und Einstellungen (`PATCH /api/events/[id]`)
  nehmen `guestCheckboxes` an; PATCH ersetzt die ganze Liste.
- Gast anlegen/ändern: `checkedBoxes` wird auf die aktuellen Kennungen des Events
  gefiltert; unbekannte Kennungen werden still verworfen (Owner hat evtl. gerade eine
  entfernt, während das Formular offen war). Gilt auch für abgesagte Gäste.
- Entfernte Checkboxen: alte Kennungen bleiben beim Gast liegen, werden aber nie
  angezeigt (die Anzeige geht über die Liste des Events). Kein Aufräumen nötig.

**Event-Dialog (Erstellen + Einstellungen)**
- Abschnitt "Checkboxen für Gäste": je Checkbox ein Textfeld + Entfernen-Knopf,
  darunter "+ Checkbox hinzufügen" (ausgeblendet bei 5). Kurzer Hinweis, dass alle
  Gäste die Haken in der Gästeliste sehen. Leere Felder werden beim Speichern ignoriert.

**Gästeformular**
- Unter "Nachricht hinzufügen": je Checkbox des Events eine Checkbox mit ihrer
  Bezeichnung. Nicht im ausgegrauten Bereich für Absagen - auch wer absagt, kann z. B.
  "Bereits bezahlt" haben. Ohne Checkboxen am Event: nichts.

**Gästeliste**
- Spaltenkopf "Information".
- Symbol aktiv (klickbar), wenn der Gast eine Nachricht hat **oder** das Event
  Checkboxen hat; sonst blass wie bisher.
- Info-Fenster (bisher `MessageDetailsDialog`): Titel "Information", Nachricht (falls
  vorhanden), darunter jede Checkbox des Events mit ☑/☐ und Bezeichnung.
- Abgesagte Gäste: das "Abgesagt"-Fenster zeigt die Checkboxen zusätzlich.
- Texte (title/aria) von "Nachricht" auf "Information" angepasst, wo sie die Spalte meinen.

**Sonstiges**
- Übersetzungen de/en/ru, nur "-" (keine langen Striche).
- Tests: Validierung (Event-Liste, Gast-Haken), Services (Filtern, PATCH),
  bestehende Tests anpassen.
- Datenschutzerklärung prüfen, ob die Gästedaten dort aufgezählt sind; falls ja, in
  allen Sprachen ergänzen (Version erhöhen, Paritätstest).
- APIs bleiben JSON und token-fähig (geplante App).

## Offen für den Umsetzer

- Genaue Platzierung und Optik im Event-Dialog, Symbol im Info-Fenster.
- Migration auf die Datenbank anwenden: erst nach Rückfrage beim Nutzer.
