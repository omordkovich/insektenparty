# QR-Code zum Teilen - Design

**Datum:** 2026-12-16 · **Status:** umgesetzt (nach mehreren Runden mit dem Nutzer angepasst)

## Warum
Neben dem Teilen-Knopf soll jedes Event seinen Link als QR-Code anbieten - vor allem zum Teilen (vor Ort vom Handy scannen lassen), unter anderem auch zum Drucken. Er soll unauffällig sein.

## Ergebnis
- Im Event-Footer (Knopfleiste neben dem "Made with GASTZILLA"-Badge) ersetzt ein QR-Icon-Knopf den früheren "Link kopieren"-Knopf. Kopieren steckt im Teilen-Knopf (Teilen-Menü bzw. unser ShareDialog).
- Der QR-Code selbst erscheint nicht auf der Seite, nur im Fenster nach Klick aufs Icon.
- Fenster: Titel, Event-Name, großer QR-Code, Link darunter, Hinweis, Knöpfe "Als Bild speichern" (immer Download) und "Teilen" (Bild + Einladungstext + Link übers Teilen-Menü; ohne Datei-Teilen nur der Link; ohne Teilen-Menü unsere Plattform-Liste).
- QR in der Farbe des "Made with GASTZILLA"-Badges bzw. der Überschriften (`--leaf-dark`), ohne eigenen Hintergrund. Dunkle Designs ergeben einen hellen Code auf dunklem Grund (vom Nutzer so gewollt; ältere Scanner-Apps können das nicht immer lesen).
- PNG (1024 px breit): Event-Name oben (bis 3 Zeilen, Schrift der Design-Überschrift), QR-Code, darunter der Link ohne `https://` (kleiner, 75 % Deckkraft, bricht nach "/" und "-" um, wird nie gekürzt), alles in `--leaf-dark`, auf der Kartenfarbe `--surface-solid`.
- Gestaltung: runde Punkte, abgerundete Eck- und Ausrichtungsquadrate (Ausrichtungsquadrate als Punkte findet ein Scanner nicht), GASTZILLA-"G" in der Mitte (nicht das Design-Logo). Fehlerkorrektur H, damit das G etwa ein Viertel der Breite überdecken darf. Der Server schickt nur das Punkteraster, gezeichnet wird im Browser.
- Sichtbar für alle (Host und Gäste), auch wenn das Event vorbei ist oder der Badge entfernt wurde.
- Jedes Design hat zwischen `--leaf-dark` und `--surface-solid` mindestens 5.4:1 Kontrast (orange ist das knappste).

## Nicht-Ziele / Anti-Ziele
- Kein gespeicherter QR-Code: der Slug ändert sich mit dem Titel, darum bei jedem Aufruf aus dem aktuellen Link erzeugt.
- Kein externer QR-Dienst (Event-Links an Dritte, Datenschutz).

## Approaches
1. **Server-seitig mit npm `qrcode`, SVG-Pfad als Prop (gewählt)** - kein QR-JS im Browser, immer aktueller Link.
2. Client-seitig generieren - mehr JS bei jedem Gast.
3. Externer QR-Dienst - Datenschutz + Abhängigkeit, verworfen.

## Später (vorgemerkt)
- PNG als kleine Einladungskarte: Event-Name, Datum, Ort, QR-Code, klein "Made with GASTZILLA", Grafiken des Designs am Rand.
