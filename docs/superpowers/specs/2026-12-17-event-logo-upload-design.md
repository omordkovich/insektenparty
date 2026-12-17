# Eigenes Logo für bezahlte Events

Stand: 2026-12-17 · Status: Entwurf zur Freigabe

## Warum

Bezahlte Events (2,99 €) sollen mehr Gegenwert bieten: Gastgeber ersetzen
das Design-Logo ihres Events durch ein eigenes Bild (z. B. Monogramm des
Brautpaars, Vereinswappen, Foto). Das Feature trägt rechtliches Risiko
(fremde Bilder, rechtswidrige Inhalte auf einem öffentlichen Link). Es soll
so gebaut sein, dass GASTZILLA das Haftungsprivileg für Hosting-Anbieter
(Art. 6 DSA) nutzen kann: keine Kenntnis, aber nach Hinweis sofort entfernen.

Vorgeschichte: Die Idee wurde am 2026-11-02 zurückgestellt, mit der Regel
"erst live, wenn echte Stripe-Zahlungen und Moderation stehen". Moderation
ist hier "Bild melden" (keine automatische Prüfung, Entscheidung des
Nutzers 2026-12-17).

## Ziele

1. Neues Owner-Icon **ganz oben** in der Leiste neben dem Event-Logo (über
   "Designs", `EventOwnerToolbar`).
2. **Kostenloses Event:** Das Icon öffnet denselben Kauf-Hinweis wie
   "Schriften & Farben" (`UnlockDialog` bzw. das Muster aus `StyleDialog`).
3. **Bezahltes Event ohne eigenes Logo:** Das Icon ist ein Upload-Button.
   Ein kleiner Dialog zeigt den Rechte-Hinweis mit Pflicht-Häkchen
   ("Ich habe die Rechte an diesem Bild; abgebildete Personen sind
   einverstanden.") und "Bild auswählen" (JPG/PNG). Nach der Auswahl
   wählt der Gastgeber den **sichtbaren Ausschnitt**: Das Bild liegt unter
   einer Kreismaske, er verschiebt es (Ziehen, auch per Touch) und zoomt
   (Regler). Erst "Übernehmen" lädt hoch. Das Bild muss nicht quadratisch
   sein.
4. **Bezahltes Event mit eigenem Logo:** Das Icon wird zum Löschen-Button.
   Nach Rückfrage ("Logo endgültig löschen?") wird das Bild aus der
   Datenbank **und aus Cloudinary** entfernt, das Design-Logo erscheint
   wieder.
5. Das eigene Logo erscheint an genau zwei Stellen: **Header der
   Event-Seite** (`Header.tsx`, heute `config.assets.logo`) und **"Meine
   Events"** (`EventList.tsx`).
6. **Designwechsel löscht ein eigenes Logo automatisch**, endgültig wie in 4.
7. **"Bild melden"** auf der Event-Seite, sobald ein eigenes Logo gezeigt
   wird (nicht für den Owner). Meldung geht per Mail an `ADMIN_EMAIL` mit
   signiertem Link "Bild entfernen".

## Nicht-Ziele

- Kein eigenes Logo in Vorschaubild (OG), Einladungskarte (PNG), QR-Code
  oder E-Mails. Die behalten das Design-Logo.
- Keine automatische Inhaltsprüfung (Cloudinary-Add-on / AWS Rekognition).
- Keine Formate außer JPG/PNG (kein SVG: XSS; kein HEIC).
- Kein Drehen, keine Filter im Ausschnitt-Werkzeug.
- Keine Admin-Oberfläche; Moderation läuft über Mail + signierten Link.
- Keine Preisänderung, kein eigenes Produkt: Teil des bezahlten Events.

## Anti-Ziele

- Ein Bild bleibt irgendwo liegen, nachdem der Owner oder der Admin es
  gelöscht hat (Cloudinary-Leiche, alte URL im CDN-Cache durch fehlende
  Versionierung).
- Ein kostenloses Event kann über die API ein Logo setzen.
- Die öffentliche Bild-URL verrät E-Mail-Adresse oder Namen des Owners.
- EXIF-Daten (GPS-Standort von Handyfotos) sind im ausgelieferten Bild.
- Eine Datei landet bei Cloudinary, die der Server nicht geprüft hat.

## Entscheidungen (vom Nutzer)

- Nur "Bild melden", keine automatische Prüfung.
- Anzeige nur im Event-Header und in "Meine Events".
- Upload-Button wird nach dem Upload zum Löschen-Button; Löschen ist
  endgültig, auch in Cloudinary.
- Designwechsel löscht das eigene Logo automatisch.
- Upload über eine eigene API-Route (Ansatz A).
- Maximalgröße 2 MB (Umsetzung siehe "Bild-Verarbeitung").

## Ansätze (Upload-Weg)

| Ansatz | Bewertung |
|---|---|
| **A: Browser verkleinert, schickt an `/api/events/[eventId]/logo`, Server prüft und lädt mit dem `cloudinary`-Paket hoch** | **Gewählt.** Nichts erreicht Cloudinary ungeprüft. Vercel-Limit 4,5 MB pro Request ist nach dem Verkleinern kein Thema. |
| B: Server stellt signierte Upload-Erlaubnis aus, Browser lädt direkt zu Cloudinary | Verworfen: Prüfung erst hinterher, abgebrochene Uploads hinterlassen Leichen. |
| C: Supabase Storage | Verworfen: Nutzer will Cloudinary, Bild-Loader (`cloudinary-loader.ts`) läuft schon darauf. |

## Bild-Verarbeitung

- **Browser:** akzeptiert JPG/PNG bis 10 MB Originalgröße (Handyfotos sind
  oft 3-8 MB). Der gewählte Ausschnitt ist ein **Quadrat** im Original
  (der Kreis ist nur die Maske). Der Browser schneidet es per Canvas aus und
  exportiert es als PNG in Kantenlänge `min(Ausschnitt in Original-Pixeln,
  256)`: **kleine Ausschnitte werden nicht hochskaliert** (Entscheidung des
  Nutzers), große auf 256 verkleinert. Zoom-Untergrenze: das Bild füllt den
  Kreis (keine leeren Ränder); Obergrenze: Ausschnitt mindestens 64
  Original-Pixel breit (eigene Entscheidung, sonst wird es zu matschig).
  Entscheidung des Nutzers: höchstens 256×256 und möglichst wenige KB.
- **Darstellung:** im Event-Header **immer 256 CSS-Pixel im Kreis**
  (`rounded-full`, `object-cover`), auch wenn die Datei kleiner ist - der
  Browser zieht sie dann auf, das Original wird nicht verändert. In "Meine
  Events" ebenfalls kreisrund (40 px). Auf Retina-Displays und bei kleinen
  Bildern wirkt es weicher als die 512-px-Design-Logos, bewusst in Kauf
  genommen. Design-Logos bleiben wie sie sind (kein Kreis).
- **Ausschnitt-Werkzeug:** eigene kleine Komponente (Ziehen per Pointer
  Events mit `touch-action: none`, Zoom-Regler, Tastatur: Pfeiltasten
  verschieben, +/- zoomen), keine neue Bibliothek - wie beim Farbkreis
  (`ColorWheel.tsx`). Alternative wäre `react-easy-crop` (fertig, eine
  Abhängigkeit mehr); eigene Entscheidung für die eigene Komponente.
  *Eigene Entscheidung, zu bestätigen:* Die 2-MB-Grenze gilt für die Datei,
  die beim Server ankommt, nicht für das Original, sonst scheitern die
  meisten Handyfotos.
- **Server (harte Grenze):** max. 2 MB, Dateityp an den Magic Bytes geprüft
  (PNG/JPEG), nicht an Endung oder `Content-Type`.
- **Cloudinary:** Upload mit Incoming-Transformation
  `c_limit,w_256,h_256,q_auto:eco` und Format WebP (Transparenz bleibt).
  Gespeichert wird also nie mehr als 256×256; Ziel sind etwa 10-30 KB pro
  Bild. Das Neu-Kodieren entfernt die Metadaten. Der Loader liefert nie
  größer aus als das Original (`c_limit`), auch wenn `next/image` die
  2x-Breite anfragt. Nachweis im Test: hochgeladenes Bild mit EXIF-GPS, ausgeliefertes
  Bild ohne.
- **Ablage:** `public_id = upload/<userId>/<eventId>`, `overwrite: true`,
  `invalidate: true`. Die in der DB gespeicherte `secure_url` enthält die
  Versionsnummer (`/v123.../`), damit nach Ersetzen kein altes Bild aus dem
  CDN kommt. Der vorhandene Loader hängt `f_auto` etc. davor.
- **Zugang:** neue Server-Variable `CLOUDINARY_URL` (lokal `.env.local`,
  Vercel). Sie zeigt auf ein **eigenes Cloudinary-Konto nur für
  hochgeladene Logos** (Entscheidung des Nutzers 2026-12-17), getrennt vom
  Konto `d6sufegz` mit den Design-Grafiken. So mischen sich die Bestände
  nicht, und eine Sperre wegen eines gemeldeten Bildes trifft nicht die
  Grafiken der ganzen Seite. Der Bild-Loader funktioniert mit beiden
  Konten (er erkennt jede `res.cloudinary.com/.../image/upload/`-URL). Heute gibt es keine Cloudinary-Zugangsdaten im Code; die
  Design-Uploads liefen über den Cloudinary-Connector. Das muss der Nutzer
  eintragen.

## Daten

- Neue Spalte `events.logo_url text null` (Migration
  `supabase/migrations/2026-12-17-event-logo.sql` + `src/db/schema.ts`).
  `null` = Design-Logo.
- Neue Spalte `events.logo_rights_confirmed_at timestamptz null`: Zeitpunkt
  des Rechte-Häkchens beim letzten Upload (Nachweis). Wird mit `logo_url`
  zusammen gesetzt und geleert.
- Angezeigt wird `logo_url` nur bei `plan = 'paid'` (wie `style`).
- Farb-Designs zeigen ihr G-Logo auf einer Kachel (`needsLogoTile`); ein
  eigenes Logo bekommt keine Kachel, sondern den Kreis (siehe Darstellung).

## API

- `POST /api/events/[eventId]/logo` (multipart): Owner-Check, `plan =
  'paid'`, Event nicht vorbei (`denyIfOver`), Häkchen `rightsConfirmed =
  true` im Formular, Größe/Typ wie oben → Cloudinary → `logo_url` setzen.
  Ersetzt ein vorhandenes Logo (gleiche `public_id`).
- `DELETE /api/events/[eventId]/logo`: Owner-Check → Cloudinary `destroy`
  (mit `invalidate: true`) → `logo_url = null`.
- Fehlermeldungen über das bestehende `err(...)`/`errorResponse`-Muster, in
  de/en/ru.

## Endgültiges Löschen an allen Stellen

Eine Funktion `deleteEventLogo(userId, eventId)` (Cloudinary `destroy`,
Fehler werden geloggt, nicht geworfen) wird **nach** der DB-Änderung
aufgerufen von:

| Auslöser | Stelle heute |
|---|---|
| Owner löscht Logo | neue DELETE-Route |
| Designwechsel | `updateEventForOwner` (wenn `themeUpdate` vom gespeicherten Design abweicht → `logo_url = null` in derselben Änderung) |
| Owner löscht Event | `deleteEventForOwner` |
| Ablauf-Job löscht Event | `deleteEventById` (Cron `event-lifecycle`) |
| Erstattung löscht Event / setzt Design zurück | `checkout-repository.ts` Rollback |
| Konto gelöscht | `auth/delete-account` → ganzer Ordner `upload/<userId>/` |
| Admin entfernt gemeldetes Bild | Moderations-Route (unten) |

**Sicherheitsnetz:** Der bestehende Cron `event-lifecycle` listet einmal
täglich die Assets unter `upload/` (Admin API, Prefix) und löscht jedes,
dessen Event nicht mehr existiert oder dessen `logo_url` nicht mehr darauf
zeigt. So bleibt auch nach einem fehlgeschlagenen `destroy` nichts liegen.

## "Bild melden" (Art. 16/17 DSA)

- Kleiner Link "Bild melden" unter/neben dem eigenen Logo auf der
  Event-Seite (nicht für den Owner).
- Formular: Grund (Auswahl: rechtswidrig/anstößig, Urheberrecht, Recht am
  eigenen Bild, Sonstiges), Begründung (Pflicht), Name, E-Mail, Häkchen
  "Ich gebe diese Meldung nach bestem Wissen ab". Name/E-Mail entfallen
  nicht, auch nicht anonym.
- Melder bekommt eine Eingangsbestätigung per Mail.
- Admin-Mail (Deutsch, an `ADMIN_EMAIL`): Bild, Event-Link, Grund,
  Begründung, Melder, signierter Link "Bild prüfen". Token nach dem Muster
  `src/lib/feedback-token.ts`, Seite + POST-Route nach dem Muster
  `src/app/api/feedback/moderate` (eigener Token-Typ, 30 Tage gültig; ein
  Token gilt nur für die `logo_url`, die gemeldet wurde, damit ein
  inzwischen ersetztes Bild nicht versehentlich entfernt wird). Auf der Seite: "Bild entfernen" mit
  Auswahl des Grunds, oder "Meldung ablehnen".
- **Entfernen:** Cloudinary `destroy` + `logo_url = null`; Owner bekommt
  eine Mail in seiner Kontosprache mit Grund und Hinweis, wie er
  widersprechen kann (Antwort an `info@gastzilla.de`). Melder bekommt das
  Ergebnis. **Ablehnen:** nur Melder bekommt das Ergebnis.
- Der Owner kann danach ein neues Logo hochladen.
- Missbrauchsschutz: höchstens eine offene Meldung pro Event und
  E-Mail-Adresse; bei mehreren Meldungen zum selben Bild bekommt der Admin
  eine Mail pro Meldung (geringes Volumen erwartet).

## Rechtstexte (alle Sprachen, Versionen hochsetzen)

- **AGB § 8:** Rechte an hochgeladenen Bildern (Urheberrecht, Recht am
  eigenen Bild, Marken), Verbot rechtswidriger Inhalte, Entfernung nach
  Meldung ohne Erstattung, Freistellung im gesetzlich zulässigen Rahmen.
- **Datenschutz:** Abschnitt 13 (Cloudinary) um hochgeladene Bilder
  erweitern: Zweck, Speicherdauer (bis Löschen/Designwechsel/Event-Ende),
  Metadaten werden entfernt; Meldungen: Daten der Melder, Zweck,
  Speicherdauer.
- `TERMS_VERSION`/`PRIVACY_VERSION` in `src/lib/legal-info.ts` hochsetzen
  (löst die vorhandene Neu-Zustimmung aus), `legal-parity.test.ts` grün.
- Feature-Liste des bezahlten Events (`src/lib/products.ts`, Preise-Seite,
  FAQ/Hilfe, llms.txt) um "eigenes Logo" ergänzen, mit Skill
  `optimizing-seo-aeo-geo`; en/ru nativ formulieren, nur "-" als Strich.
- Empfehlung: AGB-Abschnitt einmal anwaltlich querlesen lassen.

## Live-Gang

- Nicht live, solange Bezahlung im Dummy-Modus läuft, sonst kann jeder
  anonym hochladen. Regel (Server und Icon): Upload erlaubt, wenn
  `paymentMode() === "stripe"` (`src/lib/payments.ts`) oder `VERCEL_ENV !==
  "production"`. Lokal mit Stripe-Testschlüssel also nutzbar, auf
  Produktion erst mit Live-Schlüssel. Löschen und "Bild melden" sind immer
  erlaubt.
- Vercel: `CLOUDINARY_URL` setzen.
- Migration auf Produktion anwenden.

## Dem Builder überlassen

- Icon-Gestaltung (Upload/Mülleimer) im Stil von `EditIcons.tsx`.
- Genaue Texte (de/en/ru) im Rahmen der Regeln oben.
- Aufbau der Moderationsseite im Stil der Feedback-Moderation.
- Test-Aufteilung; Cloudinary-Aufrufe hinter einer kleinen Schnittstelle,
  damit Services ohne Netz testbar sind.

## Nachtrag 2026-12-17: "Verstoß melden" für alle Inhalte

### Warum
Die Meldepflicht (Art. 16 DSA) gilt für alle gespeicherten Inhalte, nicht nur
für das Logo: Event-Titel und -Texte, Ort, Kontaktangaben, Einträge in der
Gästeliste. Bisher gab es dafür nur die E-Mail-Adresse. Das vorhandene
"Bild melden" wird deshalb zu "Verstoß melden" verallgemeinert.

### Entscheidungen (vom Nutzer)
- Der Link sitzt auf der Event-Info-Seite (`/event/<slug>/info`), die ein
  Tipp auf das Logo öffnet - nicht mehr unter dem Logo.
- Für Meldungen, die nicht das Logo betreffen, kann der Admin nur
  **"Erledigt - Inhalt entfernt"** oder **"Ablehnen"** wählen. Den Inhalt
  ändert oder löscht er selbst (z. B. in Supabase); kein "Event offline
  nehmen".

### Verhalten
- **Info-Seite:** Für Gäste (nicht für den Owner) steht immer ein Link
  "Verstoß melden", bei jedem Event. Hat das Event ein eigenes Logo (bezahlt),
  steht das Logo klein daneben wie bisher.
- **Formular:** neues erstes Pflichtfeld "Was ist betroffen?":
  `logo` (nur angeboten, wenn ein eigenes Logo angezeigt wird), `texts`
  (Titel, Texte, Ort, Kontakt), `guests` (Gästeliste und Einträge), `other`.
  Danach wie bisher: Grund, Begründung, Name, E-Mail, Häkchen "nach bestem
  Wissen". Die Gründe bleiben dieselben vier.
- **Server:** `target = logo` verlangt, dass das Event gerade ein eigenes Logo
  zeigt (sonst 404 wie bisher), und speichert dessen `logo_url`. Andere Ziele
  speichern keine URL. Eine offene Meldung pro Event, E-Mail-Adresse **und
  Ziel**.
- **Admin-Mail und Moderationsseite:** zeigen das Ziel. Bei `logo` alles wie
  bisher ("Bild entfernen" mit Compare-and-Set, "Ablehnen"). Bei anderen
  Zielen: "Erledigt - Inhalt entfernt" (Status `removed`, nichts wird
  automatisch gelöscht) oder "Ablehnen" (`rejected`), beides claim-first.
- **Mails:** Melder bekommt Eingangsbestätigung und Ergebnis (Text je nach
  Ziel neutral formuliert: "die gemeldeten Inhalte"). Bei "Erledigt" bekommt
  der Owner eine Mail mit betroffenem Bereich und Grund, Widerspruch per
  Antwort an info@gastzilla.de und Hinweis auf den Rechtsweg - wie bei der
  Logo-Entfernung. Beim Schließen einer Nicht-Logo-Meldung werden andere
  offene Meldungen nicht automatisch mitgeschlossen (jede wird einzeln
  entschieden).

### Daten
- Migration `2026-12-17-content-reports.sql`: `logo_reports.target text not
  null default 'logo'` mit Check (`logo`, `texts`, `guests`, `other`);
  `logo_url` wird nullable mit Check `(target = 'logo') = (logo_url is not
  null)`; der Partial-Unique-Index wird ersetzt durch
  `(event_id, lower(reporter_email), target) where status = 'open'`.
- Tabellen-, Datei- und Funktionsnamen (`logo_reports`, `logo-report-*`)
  bleiben, um Umbau zu vermeiden; ein Kommentar erklärt, dass sie alle
  Meldungen enthalten. *Eigene Entscheidung.*

### Rechtstexte und Hilfe (de/en/ru)
- AGB § 8: Gäste können Verstöße (nicht nur Logos) über "Verstoß melden" in
  den Event-Infos melden; wir dürfen gemeldete Inhalte entfernen.
- Datenschutz (Meldungen): gilt für alle Meldungen, nicht nur Logos.
- Hilfe: neuer bzw. angepasster Eintrag "Wie melde ich einen Verstoß?".
- Versionen: weiterhin vom Nutzer aufs Deploy-Datum zu setzen.

### Nicht-Ziele
- Kein automatisches Entfernen von Texten oder Gästeeinträgen, kein
  Offline-Nehmen von Events, keine Kontosperre über die Moderationsseite.
