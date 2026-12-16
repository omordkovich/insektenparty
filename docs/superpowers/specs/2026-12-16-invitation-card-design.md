# Einladungskarte mit QR-Code - Design

**Datum:** 2026-12-16 · **Status:** freigegeben

## Änderung nach Nutzer-Feedback (2026-12-16) - geht dem Rest vor
- **Ein Fenster statt zwei:** Der Knopf im Footer ("Einladung erstellen") öffnet direkt das Fenster "Einladung". Das alte Einladungstext-Fenster gibt es dafür nicht mehr (es bleibt nur für "Termin steht fest").
- Von dort: als **Nachricht** (Text teilen, Text kopieren - mit dem Link statt des QR-Codes) oder als **Bild** (Bild teilen, Bild speichern).
- **Eine gemeinsame Formulierung** für Nachricht und Bild (Kartenlängen, Speicher-Schlüssel der Karte). Aufforderung neutral für Link und Code: de "Hier zusagen und eintragen:". *(meine Entscheidung)*
- **Passwort per Haken:** Bei geschützten Events "Passwort in der Einladung zeigen" - an: Passwort in Nachricht und Bild (unter dem Link); aus: Kasten "extra mitschicken" mit dem Passwort. Standard an, nicht gespeichert. *(meine Entscheidung)*
- **Kein "Made with GASTZILLA"** auf dem Bild.
- **QR-Code kleiner:** 320 px (mindestens 240 px) statt 420/300.
- Hinweis ohne das Beispiel "Liebe Oma,".
- **Bild wie die Event-Seite:** Hintergrund-Verlauf des Designs (`--bg-top/-mid/-bottom`), die Randgrafiken **komplett** unten links und rechts, immer in voller Kartenhöhe (sie dürfen sich in der Mitte hinter dem Kasten überlappen, damit oben nichts leer bleibt), darüber der Text in einem halbdurchsichtigen Kasten wie die Containerflächen des Designs (`--surface`, Rand `--leaf` 20 %, `--shadow`, runde Ecken). Keine Aussparung und kein Abschneiden der Grafiken mehr.

## Warum
Neben dem reinen Einladungstext soll der Gastgeber eine kleine Einladungskarte als Bild verschicken (oder ausdrucken) können: im Look des Event-Designs, mit dessen Randgrafiken links und rechts (wie auf der Event-Seite) und einem QR-Code statt des Links. Damit lassen sich auch individuelle Einladungen machen - an eine einzelne Person ("Liebe Oma,") oder an eine ganze Gruppe. Im QR-Spec (2026-12-16-qr-code-share-design.md) war das als "Später" vorgemerkt.

## Ziele
- Ein Bild (PNG), das nach dem Event aussieht: Design-Farben, Design-Schrift, Randgrafiken, QR-Code.
- Bearbeiten genau wie beim Einladungstext: Zeile für Zeile, Event-Fakten fest, Formulierungen dazwischen als Textfelder, nur im Browser gespeichert, "Zurücksetzen".
- Eine Karte für alle Fälle: die vorgegebenen Formulierungen sprechen niemanden direkt an und passen für eine Person wie für eine Gruppe. Persönlich wird die Karte, indem man die Anrede überschreibt.
- Speichern als PNG und Teilen übers Teilen-Menü, wie beim QR-Bild.

## Nicht-Ziele / Anti-Ziele
- **Kein Schalter** "Für alle / Persönlich" (vom Nutzer verworfen).
- Kein Passwort auf der Karte - ein Bild wird leicht weitergeleitet. Bei geschützten Events zeigt das Kartenfenster unter dem Hinweis einen Kasten: Passwort steht nicht auf der Karte, extra mitschicken, mit dem Passwort zum Markieren.
- Keine Karte für Gäste (die haben weiter den QR-Code); keine Karte für die "Termin steht fest"-Nachricht.
- Nichts auf dem Server gespeichert, kein externer Dienst, keine neue Bibliothek.
- Anti-Ziel: Vorschau und gespeichertes Bild weichen voneinander ab.
- Anti-Ziel: Text ragt in die Grafiken oder wird abgeschnitten, ohne dass der Gastgeber es in der Vorschau sieht.

## Approaches
1. **Im Browser auf Canvas zeichnen, aufbauend auf dem QR-PNG (gewählt).** Schrift und Farben des Designs sind auf der Seite schon da, die Cloudinary-Grafiken dürfen mit `crossOrigin="anonymous"` gezeichnet werden. Die Vorschau ist das fertige Bild selbst. Kein Server, keine Abhängigkeit.
2. Server baut das Bild (wie `opengraph-image.tsx`): jede Design-Schrift müsste als Datei auf den Server, die Formulierungen aus dem localStorage müssten mitgeschickt werden. Mehr Teile, gleiches Ergebnis.
3. HTML-Karte + Bibliothek, die sie "abfotografiert": bequemes Layout, aber oft unzuverlässig mit fremden Bildern und Schriften, neue Abhängigkeit.

## Entscheidungen

### Ort und Sichtbarkeit
- Im Einladungstext-Fenster unten in der Knopfreihe, neben "Text kopieren", ein Knopf **"Einladungskarte erstellen"** (vom Nutzer so festgelegt; zuerst war das QR-Fenster geplant, dann verworfen). Er öffnet das Karten-Fenster an Stelle des Text-Fensters; "Schließen" führt zurück zum Text.
- Damit nur für den Gastgeber und nicht, wenn das Event vorbei ist - wie der Einladungstext. Nicht im Fenster "Termin steht fest" nach einer Abstimmung.

### Fenster
- Aufbau wie `InvitationTextDialog`: Überschrift, kurzer Hinweis ("nur für dich sichtbar"), dann die Zeilen:
  1. Anrede (Textfeld)
  2. Einleitung (Textfeld)
  3. Event-Name (fest)
  4. Wann (fest; "Termin folgt" / "wird abgestimmt" wie beim Text)
  5. Wo (fest, nur wenn ausgefüllt)
  6. Aufforderung (Textfeld)
  7. QR-Code (fest, als kleines Symbol/Platzhalter in der Zeilenliste)
  8. Gruß (Textfeld)
  9. Name des Gastgebers (fest, nur wenn ausgefüllt)
- Darunter die Live-Vorschau: das PNG selbst (als `<img>`), neu gezeichnet kurz nach jeder Änderung.
- Knöpfe: Zurücksetzen, Schließen, Teilen, Als Bild speichern (primär). Fehlermeldungen wie im QR-Fenster.

### Formulierungen
- Eigene Formulierungen für die Karte, getrennt vom Einladungstext (eigener localStorage-Schlüssel pro Event), weil auf der Karte "Code scannen" statt "über diesen Link" steht und die Felder kürzer sein müssen. *(meine Entscheidung)*
- Vorgaben neutral (Einzelperson oder Gruppe), z. B. de: "Hallo!" / "Herzliche Einladung zu:" / "Code scannen, zusagen und eintragen:" / "Ich freue mich!". en und ru werden eigenständig für Muttersprachler formuliert, nicht übersetzt; ru mit "вы".
- Längengrenzen kürzer als beim Text, so gewählt, dass die Karte bei längsten Texten noch lesbar bleibt (Richtwert: Anrede 40, Einleitung 120, Aufforderung 120, Gruß 80 Zeichen; endgültig nach Sichtprüfung). *(meine Entscheidung)*
- Sprache der Vorgaben: wie beim Einladungstext (`useLocale`).

### Karte (PNG)
- Hochformat im Postkarten-Verhältnis 1:√2, ca. 1080 × 1528 px - gut fürs Handy, druckbar als A6. *(meine Entscheidung)*
- Hintergrund `--surface-solid`, Text und QR in `--leaf-dark` (wie das QR-PNG, Kontrast dort schon geprüft). Event-Name in der Design-Überschriftsschrift, Rest in der Fließtextschrift.
- Randgrafiken (`assets.plantsLeft` / `plantsRight`, 500 × 1024) links und rechts am Rand, unten verankert wie auf der Event-Seite; der Text steht in einer Mittelspalte, die nicht in die Grafiken ragt. Fehlt eine Grafik (z. B. Design "schwarz"), bleibt die Seite leer; die Mittelspalte bleibt gleich breit.
- QR-Code mit dem bestehenden Zeichner (`qrSvgMarkup`, G in der Mitte), groß genug zum Scannen vom Bildschirm und vom Ausdruck.
- Klein unten: Link ohne `https://` (Ausweichweg, wenn Scannen nicht klappt) und "Made with GASTZILLA" - letzteres nicht, wenn der Badge gekauft entfernt wurde. *(meine Entscheidung)*
- Texte werden umbrochen (bestehende `wrapText`/`wrapLink`); passt es trotzdem nicht, schrumpft die Schrift schrittweise bis zu einer Untergrenze, statt abzuschneiden.
- Dateiname analog `qrFileName`, z. B. `<slug>-einladung.png`.

### Teilen
- Wie im QR-Fenster (`qrShareMethod`): Datei teilen, wenn möglich, mit kurzem Begleittext und Link; sonst nur Link; sonst unsere Plattform-Liste.

## Dem Umsetzer überlassen
- Genaue Maße, Abstände, Schriftgrößen und wie weit die Grafiken in die Karte reichen - nach Sichtprüfung in mehreren Designs (hell, dunkel, ohne Grafiken) und mit langen Texten.
- Gemeinsame Teile aus `ShareQrCode` / `InvitationTextDialog` herausziehen (Canvas-Zeichnen, Wording-Speicher, Zeilen-Editor), wo es Doppelungen vermeidet.
- Tests: Zeilenaufbau und Vorgaben (alle drei Sprachen), Wording-Parsing mit Längen, Layout-Berechnung ohne Canvas.

## Projektregeln, die gelten
- Nur "-" als Strich in allen Texten (`src/no-long-dash.test.ts`).
- Neue Texte in de, en, ru (`messages/*.json`).
- Keine Commits durch Claude.
