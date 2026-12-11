# Echte Bezahlung mit Stripe Checkout

**Datum:** 2026-12-08
**Status:** Entwurf, mit dem Nutzer abschnittsweise abgestimmt (wartet auf Durchsicht)
**Baut auf:** `2026-09-23-paid-features-design.md` (Ledger `user_entitlements`),
`2026-11-02-free-event-and-expiry-design.md` (Produktmodell, Freischalt-Dialog,
Dummy-Käufe), `2026-11-13-i18n-design.md` (de/en/ru)

## Warum

Alle Käufe sind heute Dummy-Käufe (`PAYMENTS_DUMMY=true`): Sie schreiben eine
Ledger-Zeile, ohne dass Geld fließt. Seit 2026-12-03 ist das Gewerbe angemeldet
(Einzelunternehmen, Geschäftsbezeichnung BALODEC), das Stripe-Konto ist
eingerichtet. Jetzt soll wirklich bezahlt werden.

## Ziele

- Die vier Kaufanlässe des Freischalt-Dialogs (Event freischalten, weiteres
  Event, Design, ohne GASTZILLA-Hinweis) laufen über die gehostete
  Stripe-Checkout-Seite.
- Freigeschaltet wird nur, was bezahlt ist, genau einmal, auch wenn Webhook und
  Rückkehr gleichzeitig kommen.
- Pflichten für digitale Inhalte an Verbraucher werden erfüllt: Verzicht auf das
  Widerrufsrecht vor dem Kauf, Bestellbestätigung mit AGB und
  Widerrufsbelehrung, elektronischer Widerrufsbutton (RL (EU) 2023/2673).
- Es wird nie ein anderer Preis berechnet als der, der auf der Seite steht.

## Nicht-Ziele

- Abos, Bundles, Gutscheine, Rechnungen mit Rechnungsnummer (Stripe schickt
  einen Zahlungsbeleg; für Privatkunden reicht das).
- Automatische Erstattung. Erstattungen macht der Owner von Hand im
  Stripe-Dashboard; der Webhook zieht danach nach.
- Stripe Tax (bleibt aus, Bruttopreise inkl. 19 % USt., siehe „Bekannte Grenzen“).
- Abschalten des Wartungsmodus (eigene Entscheidung).

## Entscheidungen (mit dem Nutzer abgestimmt)

| Frage | Entscheidung |
|---|---|
| Bezahlseite | Gehostete Stripe-Checkout-Seite (Weiterleitung) |
| Produkte | Einzeln: `paid_event` 2,99 €, `theme` 0,99 €, `no_badge` 0,99 €. Bundles später |
| Preise | Im Stripe-Dashboard, per `lookup_key` (= Produktschlüssel) referenziert. Angezeigt wird weiter `src/lib/products.ts`; der Server prüft vor jedem Kauf, dass beide übereinstimmen |
| Freischalten | Idempotentes `fulfillCheckout(sessionId)`, aufgerufen vom Webhook **und** von der Rückkehrseite |
| Bestätigung | Eigene Mail (Bestelldaten, Verzichtsbestätigung, AGB + Widerrufsbelehrung als Anhang) plus Stripe-Zahlungsbeleg |
| Kaufeinstieg | Freischalt-Dialog (wie heute) + Bereich „Meine Käufe“ im Konto-Dialog |
| Widerrufsrecht | Pflicht-Checkbox „sofortige Freischaltung, Widerrufsrecht erlischt“ (§ 356 Abs. 5 BGB) + Checkbox Volljährigkeit/Zustimmung der Eltern; Widerrufsbutton 14 Tage in „Meine Käufe“; Erstattung entscheidet der Owner |
| Kartenauszug | `BALODEC* GASTZILLA` (Präfix im Dashboard, Suffix per Code) |
| PayPal | Über Stripe. **Pflicht vor dem Live-Gang**, als eigener Schritt nach der Umsetzung (siehe Live-Gang) |
| Steuer | Kein `automatic_tax`; Stripe Tax im Dashboard aus |

## Stripe-Konto (bereits eingerichtet)

- Konto `acct_1UInqz2EYbweLKgF`, Unternehmensname BALODEC, Einzelunternehmen,
  Auszahlung auf Revolut Pro.
- Sandbox: drei Produkte mit Einmalpreisen und den Lookup-Keys `paid_event`
  (299), `theme` (99), `no_badge` (99), geprüft am 2026-12-07.
- Test-Schlüssel steht in `.env.local` als `STRIPE_SECRET_KEY` (`sk_test_…`).
- Zahlungsarten im Dashboard: Karte, Apple Pay, Google Pay, (PayPal). SEPA-
  Lastschrift und Klarna aus. Stand 2026-12-11 (Nutzer): Karte, PayPal, Apple
  Pay, Google Pay, Amazon Pay und Link aktiv - die Website nennt sie aus
  `PAYMENT_METHODS` (`src/lib/products.ts`): Kaufdialoge (§ 312j BGB), Hilfe,
  llms.txt. Bei Änderungen im Dashboard die Liste mitziehen. Der Code setzt keine `payment_method_types`, das
  Dashboard entscheidet; asynchrone Zahlungen werden trotzdem korrekt behandelt.

## Datenmodell

**Neue Tabelle `purchases`** (Migration in `supabase/migrations/`, RLS an,
keine Policies; nur serverseitig über Drizzle):

| Spalte | Typ | Bedeutung |
|---|---|---|
| `id` | uuid PK | auch Bestellnummer (gekürzt in Mails) |
| `user_id` | uuid null, FK → `auth.users` **on delete set null** | Käufer; der Kauf bleibt nach Kontolöschung als Nachweis |
| `product` | text, check in (`paid_event`, `event_upgrade`, `theme`, `no_badge`) | |
| `event_id` | uuid null, FK → `events` on delete set null | Ziel bei `event_upgrade` / `no_badge` |
| `theme` | text null | Ziel bei `theme` |
| `status` | text, check in (`pending`, `paid`, `refunded`, `expired`) | |
| `fulfillment` | text null, check in (`unlocked`, `credit`, `no_effect`) | Ergebnis des Freischaltens (siehe Regeln) |
| `livemode` | boolean | Testkäufe (Sandbox) bleiben erkennbar; lokal läuft die App gegen die Produktions-DB |
| `stripe_session_id` | text unique null | gesetzt direkt nach dem Erzeugen der Session |
| `stripe_payment_intent_id` | text unique null | gesetzt beim Freischalten; für `charge.refunded` |
| `amount_cents`, `currency` | int, text null | aus der bezahlten Session |
| `return_path` | text | wohin der Nutzer zurückkommt (nur relative Pfade, `isSafeRelativePath`) |
| `locale` | text | Sprache für Bezahlseite und Mails |
| `consent_waiver_at`, `consent_minor_at` | timestamptz | Nachweis der beiden Pflicht-Checkboxen |
| `paid_at`, `confirmation_sent_at`, `refunded_at`, `withdrawal_requested_at` | timestamptz null | |
| `created_at` | timestamptz | |

**`user_entitlements`:** neue Spalte `purchase_id uuid null`, FK → `purchases`
on delete set null. Quelle der Zeilen aus echten Käufen: `source = 'stripe'`.

## Produkte und Lookup-Keys

| Kaufart (`purchases.product`) | Lookup-Key | Ziel | Wirkung |
|---|---|---|---|
| `paid_event` (weiteres Event) | `paid_event` | - | unbenutztes Guthaben |
| `event_upgrade` (dieses Event freischalten) | `paid_event` | `event_id` | Event wird `paid`, Guthaben sofort verbraucht |
| `theme` | `theme` | `theme` | Ledger-Zeile `theme:<key>` |
| `no_badge` | `no_badge` | `event_id` | `badge_hidden = true` + Ledger-Zeile |

Ein vorhandenes Guthaben wird beim Freischalten eines Events weiterhin **ohne**
Zahlung eingelöst (heutiger Weg im Dialog bleibt).

## Ablauf

1. **Freischalt-Dialog:** wie heute, dazu die zwei Pflicht-Checkboxen und Links
   zu AGB und Widerrufsbelehrung. Button „Weiter zur Bezahlung“ erst aktiv, wenn
   beide Häkchen gesetzt sind.
2. **`POST /api/checkout`** (Login + AGB-Zustimmung wie `/api/purchases`,
   token-fähig für die geplante App):
   - Body: `product`, Ziel (`eventId` / `theme`), `returnPath`, beide Consents.
   - Prüft wie der Dummy-Kauf: eigenes Event, nicht „vorbei“, gültiges
     Premium-Design; lehnt ab, was der Nutzer schon hat (409).
   - Holt den Stripe-Preis per Lookup-Key (kurz zwischengespeichert) und
     vergleicht Betrag und Währung mit `products.ts`. Abweichung oder Stripe
     nicht erreichbar → 503, Fehler geloggt, nichts angelegt.
   - Legt `purchases` mit `pending` an, erzeugt die Session und speichert deren ID.
     Session-Parameter: `mode: payment`, eine Position mit dem Preis,
     `customer_email`, `client_reference_id` = User-ID, `metadata.purchase_id`,
     `payment_intent_data.statement_descriptor_suffix = "GASTZILLA"` und
     `metadata.purchase_id`, `locale` = Kontosprache, `expires_at` = jetzt + 30 Min,
     `success_url` = `return_path?kauf={CHECKOUT_SESSION_ID}`,
     `cancel_url` = `return_path?kauf=abgebrochen`, **kein** `automatic_tax`.
   - Antwort: `{ url }`; der Browser leitet weiter.
3. **Rückkehr** (`?kauf=…`): Die Seite ruft serverseitig `fulfillCheckout` auf,
   bevor sie Freischaltungen lädt, und zeigt einen Hinweis (nur dem Käufer):
   - bezahlt: „Danke! … ist freigeschaltet.“ Bei „weiteres Event“ öffnet sich
     danach der Erstellen-Dialog (wie heute nach dem Dummy-Kauf).
   - Zahlung läuft noch: „Deine Zahlung wird bestätigt, die Freischaltung folgt
     automatisch.“
   - `abgebrochen`: „Kauf abgebrochen, es wurde nichts berechnet.“
   Danach wird `?kauf=` per `router.replace` aus der Adresse entfernt.
4. **`POST /api/stripe/webhook`** (Rohdaten, Signatur mit `STRIPE_WEBHOOK_SECRET`):
   - `checkout.session.completed`, `checkout.session.async_payment_succeeded`
     → `fulfillCheckout`
   - `checkout.session.expired`, `checkout.session.async_payment_failed`
     → Status `expired` (nur aus `pending`)
   - `charge.refunded` (nur Vollerstattung; Teilerstattung wird geloggt)
     → Status `refunded`, `refunded_at`, Rücknahme (siehe Regeln)
   - Andere Events → 200, ignoriert. Falsche Signatur → 400. Fehler beim
     Verarbeiten → 500 (Stripe wiederholt bis zu 3 Tage).
5. **`fulfillCheckout(sessionId)`:**
   - Holt die Session selbst von Stripe (nichts vom Aufrufer übernehmen) und
     verlangt `payment_status = paid`; sonst nichts tun.
   - Eine Transaktion unter der bestehenden Ledger-Sperre des Nutzers
     (`lockUserLedger`): `update purchases set status = 'paid' … where id = ? and
     status = 'pending' returning`. Nur wer dabei gewinnt, schaltet frei (Regeln
     unten, über die vorhandenen Funktionen `upgradeEventToPaid`,
     `hideEventBadge`, `insertEntitlement`, mit Quelle `stripe` und
     `purchase_id`) und setzt `fulfillment`.
   - Nach der Transaktion: Bestellbestätigung senden, `confirmation_sent_at`
     setzen. Bei `no_effect` zusätzlich Admin-Mail.

## Regeln beim Freischalten (reine Funktion, testbar)

| Kauf | Zustand beim Bezahlen | Ergebnis |
|---|---|---|
| `paid_event` | - | Guthaben, `unlocked` |
| `event_upgrade` | Event existiert, gehört dem Käufer, nicht „vorbei“, noch `free` | Event `paid`, Guthaben verbraucht, `unlocked` |
| `event_upgrade` | Event weg, „vorbei“ oder schon `paid` | **Guthaben** (nichts geht verloren), `credit` |
| `theme` | Design noch nicht freigeschaltet | Ledger-Zeile, `unlocked` |
| `theme` | schon freigeschaltet (z. B. parallel doppelt gekauft) | `no_effect` → Admin-Mail zum Erstatten |
| `no_badge` | Event existiert, gehört dem Käufer, nicht „vorbei“, Hinweis noch sichtbar | Hinweis aus, Ledger-Zeile, `unlocked` |
| `no_badge` | sonst | `no_effect` → Admin-Mail |
| jeder | Konto gelöscht (`user_id` null) | `no_effect` → Admin-Mail |

**Rücknahme bei Erstattung (`charge.refunded`):** geändert 2026-12-09, siehe
Nachtrag „Vollständige Rücknahme bei Erstattung“.

## Oberfläche

- **Freischalt-Dialog** (`UnlockDialog`, `DesignPurchaseOptions`): Checkboxen,
  Rechtslinks, „Weiter zur Bezahlung“, Ladezustand, Fehler im vorhandenen
  Fehlerfeld. Der Hinweis „Testphase - es wird nichts berechnet“ erscheint nur
  noch im Dummy-Modus.
- **Konto-Dialog, Bereich „Meine Käufe“** (nur wenn es Käufe gibt; Daten über
  `GET /api/purchases`, token-fähig): Datum, Produkt mit Event-Titel bzw. Design,
  Preis, Status (bezahlt / erstattet / Widerruf eingegangen am …). Testkäufe
  (`livemode = false`) nur, wenn die App selbst im Testmodus läuft.
- **Widerrufsbutton:** „Vertrag widerrufen“ an jedem bezahlten Kauf bis 14 Tage
  nach `paid_at`, auch wenn das Widerrufsrecht durch den Verzicht wohl erloschen
  ist. Zweiter Schritt „Widerruf bestätigen“. `POST /api/purchases/[id]/withdraw`:
  eigener Kauf, Status `paid`, innerhalb der Frist, nicht schon widerrufen (409);
  setzt `withdrawal_requested_at`, schickt Eingangsbestätigung + Admin-Mail.
- Alle Texte in de/en/ru, nur „-“ als Strich.

## E-Mails (Kontosprache, Text + HTML wie die bestehenden Mails)

1. **Bestellbestätigung an den Käufer:** Bestellnummer, Produkt, Ziel, Preis
   inkl. 19 % USt., Datum; Anbieter BALODEC, Inh. Oleg Mordkovich, Anschrift;
   Bestätigung des Verzichts auf das Widerrufsrecht (§ 312f Abs. 3 BGB); Link
   „Meine Käufe / Vertrag widerrufen“. **Anhänge:** AGB und Widerrufsbelehrung
   als HTML-Dateien, gerendert aus denselben Komponenten wie die Seiten; immer
   die verbindliche deutsche Fassung, bei en/ru zusätzlich die Übersetzung.
   `sendEmail` bekommt dafür eine `attachments`-Option.
2. **Eingangsbestätigung des Widerrufs an den Käufer:** welcher Kauf, Datum und
   Uhrzeit des Eingangs, „wir melden uns“.
3. **An den Owner** (`ADMIN_EMAIL`, Standard `info@gastzilla.de`, nur Deutsch):
   jeder Widerruf; jeder Kauf mit `no_effect` (Erstattung nötig).

**Nachholen:** Der tägliche Lifecycle-Cron schickt die Bestellbestätigung für
bezahlte Käufe ohne `confirmation_sent_at`, deren `paid_at` mindestens eine
Stunde zurückliegt (SMTP-Ausfall, Fehler nach der Transaktion).

## Konfiguration

| Variable | Wirkung |
|---|---|
| `STRIPE_SECRET_KEY` | gesetzt → echter Checkout (Test- oder Live-Modus je nach Schlüssel) |
| `STRIPE_WEBHOOK_SECRET` | Signaturprüfung des Webhooks (lokal: Wert aus `stripe listen`) |
| `PAYMENTS_DUMMY=true` | nur ohne `STRIPE_SECRET_KEY`: Dummy-Käufe wie heute |
| keins von beiden | Dialog zeigt „Bald verfügbar“, Kauf-Endpunkte antworten 403 |
| `ADMIN_EMAIL` | Empfänger der Owner-Mails (Standard `info@gastzilla.de`) |

`.env.example` bekommt die neuen Variablen (ohne Werte).

## Rechtstexte

- **Widerrufsbelehrung** (de/en/ru): Hinweis auf den Widerrufsbutton in „Meine
  Käufe“; das TODO im Kopf der Komponente entfällt. `WITHDRAWAL_VERSION` erhöhen.
- **AGB:** unverändert (`TERMS_VERSION` bleibt; keine neue Zustimmung).
- **Datenschutz:** Abschnitt Stripe prüfen, ob er die gespeicherten Kaufdaten
  (inkl. Consent-Zeitpunkte) abdeckt; PayPal wird ergänzt, sobald PayPal aktiv
  ist (Live-Gang). Jede Änderung in allen drei Sprachen, Paritätstest.
- **Öffentliche Texte** (FAQ, Hilfe-Chat de/en/ru, Dialog): „bald“ und
  Test-Hinweise erst beim Live-Gang entfernen, mit dem Skill
  `optimizing-seo-aeo-geo`.

## Tests

- **Reine Funktionen:** Produkt → Lookup-Key; Preisschutz (Betrag/Währung);
  Regeln beim Freischalten (alle Zeilen der Tabelle); Widerrufsfrist.
- **Services** (Stripe-Client gemockt): Checkout ohne Consents → 400, fremdes
  Event → 404, schon gekauft → 409, Preis abweichend → 503, `return_path`
  fremd → 400; `fulfillCheckout` zweimal → einmal freigeschaltet, eine Mail;
  unbezahlte Session → nichts; Erstattung nimmt alles zurück (refundRollback);
  Widerruf: Frist abgelaufen, doppelt, fremder Kauf.
- **Webhook-Route:** echte Signaturprüfung (`stripe.webhooks.generateTestHeaderString`),
  falsche Signatur → 400, unbekanntes Event → 200.
- **Cron:** fehlende Bestätigungen werden einmal nachgeschickt.
- **Rechtstexte:** `legal-parity.test.ts`, `no-long-dash.test.ts`.
- **Von Hand in der Sandbox** (nur mit Testkonten; lokal = Produktions-DB):
  `stripe listen --forward-to localhost:3000/api/stripe/webhook --api-key <Testschlüssel>`;
  Karten `4242 4242 4242 4242` (ok), `4000 0025 0000 3155` (3-D-Secure),
  `4000 0000 0000 9995` (abgelehnt); Abbruch; Erstattung im Dashboard;
  Widerrufsbutton; alle Mails samt Anhängen.

## Live-Gang (Checkliste)

1. Stripe-Konto vollständig verifiziert.
2. Zahlungsarten im Dashboard (Live): Karte, Apple Pay, Google Pay an;
   **PayPal, Klarna und SEPA-Lastschrift aus**. Entscheidung des Nutzers
   2026-12-09: zunächst ohne PayPal live gehen (PayPal über Stripe kostet
   Stripes 0,2 % + 0,10 € zusätzlich zu PayPals eigenen Gebühren), Preise
   bleiben 2,99 € / 0,99 € / 0,99 €. PayPal evtl. später - dann: Antrag im
   Dashboard, PayPal-Geschäftskonto verbinden, Sandbox-Test, Datenschutz um
   PayPal ergänzen (de/en/ru, `PRIVACY_VERSION`); Alternative PayPal direkt
   (Mikrozahlungstarif) wäre ein eigenes Projekt inkl. AGB-Änderung.
3. Die drei Produkte im Live-Modus mit denselben Lookup-Keys und Preisen.
4. Migration `purchases` **vor** dem Deploy ausführen (additiv, alter Code
   ignoriert sie). Erledigt am 2026-12-08.
5. Vercel: `STRIPE_SECRET_KEY` (live), `STRIPE_WEBHOOK_SECRET`, `ADMIN_EMAIL`,
   `INVOICE_TAX_NUMBER` (Steuernummer des Betriebs für die Rechnungs-Fußzeile,
   § 14 UStG - Pflicht, solange es keine USt-IdNr gibt; geprüft 2026-12-11:
   keine USt-IdNr); `PAYMENTS_DUMMY` entfernen. **Bis dahin keinen `STRIPE_SECRET_KEY` auf
   Vercel** (auch nicht für Preview). Ein Test-Schlüssel auf Produktion schaltet
   die Zahlung ab (Schutz im Code), ein Live-Schlüssel ohne die anderen Schritte
   macht jeden Kauf unmöglich. Der Schutz liest `VERCEL_ENV`: Unter Project
   Settings → Environment Variables muss „Automatically expose System
   Environment Variables“ an bleiben (Standard).
   - Im Stripe-Dashboard: **Adaptive Pricing aus**, Kunden-E-Mails
     „Erfolgreiche Zahlungen“ an, Zahlungsbeschreibung `BALODEC` (lang und kurz)
     gesetzt.
   - **Wartungsmodus aus** (`MAINTENANCE_MODE`), sonst sind „Meine Käufe“ und
     der Widerrufsbutton auf gastzilla.de nicht erreichbar.
6. Webhook-Endpunkt `https://gastzilla.de/api/stripe/webhook` im Dashboard mit
   den fünf Events aus „Ablauf“, Punkt 4.
7. Steuersatz im Live-Modus: „USt. 19 % inklusive, Deutschland“ (Land DE,
   inklusive) angelegt und aktiv. Fehlt er, entstehen Rechnungen ohne
   Steuerzeile (der Code schreibt dann ins Log und mailt dem Owner einmal pro
   Prozess).
8. Rechnungseinstellungen: Firmenname BALODEC und Adresse, optional ein
   Nummernpräfix.
9. Kunden-E-Mails: „Erfolgreiche Zahlungen“ und „Abgeschlossene Rechnungen“
   (finalized invoices) an.
10. Stripe-Produktname des Preises `paid_event` neutral, z. B.
    „Event (GASTZILLA)“ (der Name steht auf der Rechnung).
11. Bei jeder Erstattung zusätzlich im Dashboard eine Gutschrift (Credit Note)
    zur Rechnung ausstellen.
12. Texte: „bald“ und Test-Hinweise entfernen (FAQ, Hilfe-Chat, Dialog).
13. Erster echter Kauf durch den Owner mit eigener Karte, danach im Dashboard
    erstatten. Dabei prüfen: Die Rechnung zeigt die Zeile „19 % inkl.“, Name und
    Adresse des Verkäufers (BALODEC) und die Produktbeschreibung.

## Bekannte Grenzen

- **Umsatzsteuer:** fester Bruttopreis inkl. 19 %. Bei mehr als 10.000 €
  B2C-Umsatz pro Jahr in andere EU-Länder gilt der Steuersatz des Kundenlandes
  (OSS); dann Stripe Tax oder Länderpreise neu bewerten.
- **Gebühren:** Bei 0,99 € geht rund ein Viertel an Stripe (ca. 1,5 % + 0,25 €),
  bei PayPal mehr. Preisgestaltung bleibt Entscheidung des Owners.
- **Kartenauszug:** Das Suffix `GASTZILLA` gibt es nur bei Kartenzahlungen; bei
  PayPal und anderen steht nur `BALODEC`.
- **Konto löschen und neu registrieren** bleibt wie bisher eine Lücke beim
  Free-Event (siehe Spec vom 2026-11-02).

## Dem Builder überlassen

- Genaue Texte in Dialog, Hinweisen und Mails (Ton wie die bestehenden Texte).
- Aufteilung auf Repository/Service nach der Layered Architecture; ob
  `/api/purchases` (Dummy) und `/api/checkout` zusammengelegt werden.
- Wie lange der Stripe-Preis zwischengespeichert wird.

## Nachtrag 2026-12-09: „Weiteres Event“ wird sofort angelegt

**Warum:** Ein unbenutztes Event-Guthaben ähnelt einem Gutschein. Ob das
Widerrufsrecht dafür mit dem Verzicht erlischt, ist rechtlich unsicher. Wird
das Event direkt mit der Zahlung angelegt, ist die Leistung sofort erbracht
wie bei den anderen Produkten (Entscheidung des Nutzers, Variante B).

- Kauf `paid_event`: Nach der Zahlung legt der Server sofort ein bezahltes
  Event an und verbraucht dabei das Guthaben (gleiche Regeln wie „Event
  erstellen“: Kontingent, Slug, Sperre). Nur der Aufruf, der das Freischalten
  gewinnt (Webhook oder Rückkehrseite), legt an - genau ein Event pro Kauf.
- Startwerte: Titel „Mein Event“ / „My event“ / „Моё мероприятие“ in der
  Seitensprache beim Kauf (`purchases.locale`), Event-Sprache ebenso; Termin
  offen; übrige Felder leer mit den üblichen Platzhaltern. Design: das vor dem
  Kauf gewählte (Design-Seite „Mit diesem Design starten“), sonst `weiss` bei
  hellem und `schwarz` bei dunklem Seitenmodus (`html[data-site-theme]`) - der
  Browser schickt den Wunsch mit, gespeichert in `purchases.theme`.
- Vor dem Kauf wird nichts eingegeben: Der gesperrte Button „Event erstellen“
  öffnet direkt den Kaufdialog. Im Erstellen-Dialog des freien Events wird kein
  ganzes Event mehr gekauft (Hinweis: erst erstellen, dann freischalten);
  „Nur dieses Design“ bleibt dort kaufbar.
- Rückkehr: direkt auf die neue Event-Seite mit dem Hinweis „Dein neues Event
  ist angelegt - du kannst jetzt alles anpassen.“ Die Bestellbestätigung nennt
  das Event mit Link.
- Fehler beim Anlegen (z. B. DB): Das bezahlte Guthaben bleibt unbenutzt
  stehen, der Kunde kann das Event von Hand anlegen; Fehler wird geloggt.
- Erstattung: Das Event bleibt (wie beim freigeschalteten Event).
- Dummy-Modus und manuelle Guthaben bleiben unverändert.

## Nachtrag 2026-12-09: Rechnungen über Stripe

Entscheidung des Nutzers: automatische Stripe-Rechnung zu jedem Kauf (Kosten
0,4 % pro Rechnung, ca. 1 Cent pro Kauf), kein eigenes Rechnungssystem.

- Checkout mit `invoice_creation.enabled = true`; Stripe erstellt nach der
  Zahlung eine nummerierte Rechnung (PDF) und mailt sie mit.
- Steuer: Die Position bekommt einen Stripe-Steuersatz „19 % inklusive“
  (manueller Tax Rate, kein Stripe Tax). Der Server sucht ihn automatisch
  (aktiv, inklusive, 19 %, Deutschland; kurz zwischengespeichert). Fehlt er:
  Rechnung ohne Steuerzeile, Warnung im Log. Bei `LEGAL_INFO.smallBusiness`:
  kein Steuersatz, dafür § 19-Hinweis im Rechnungsfuß.
- Rechnungsfuß: BALODEC, Inh. Oleg Mordkovich, Anschrift (aus `LEGAL_INFO`).
- „Meine Käufe“: Button „Rechnung“ an jedem bezahlten/erstatteten Kauf. Der
  Server (`GET /api/purchases/[id]/invoice`, eigener Kauf) holt die Rechnung
  frisch von Stripe (Session → Rechnung) und gibt den Link zur Stripe-
  Rechnungsseite zurück (dort PDF-Download); öffnet in neuem Tab. Ohne
  Rechnung (ältere Käufe): „Für diesen Kauf gibt es keine Rechnung.“ Keine
  DB-Änderung.
- Live-Checkliste: im Dashboard (Sandbox und Live) Steuersatz „USt. 19 %
  inklusive, DE“ anlegen; unter Einstellungen → Rechnungen Firmenname/Adresse
  und optional Nummernpräfix; Kunden-E-Mails für Rechnungen an.

## Nachtrag 2026-12-09: Hinweis und freiwilliger Grund beim Widerruf

- Der Widerrufsbutton bleibt (Pflicht nach § 356a BGB), nur in „Meine Käufe“.
- Bestätigungsschritt zeigt wahrheitsgemäß: „Du hast beim Kauf zugestimmt,
  dass wir die Erweiterung sofort freischalten. Dein Widerrufsrecht ist damit
  in der Regel erloschen. Wir prüfen jeden Widerruf und melden uns per E-Mail.“
- Freiwillige Auswahl „Grund (freiwillig)“ nur mit Gründen, die eine
  Erstattungspflicht auslösen können: Keine Angabe (Voreinstellung),
  „Funktioniert nicht / wurde nicht freigeschaltet“ (`not_working`), „Ohne
  Zustimmung der Eltern gekauft (unter 18)“ (`no_parental_consent`). Kein
  Pflichtfeld (§ 355 Abs. 1 BGB: keine Begründung nötig), kein Freitext.
- Neue Spalte `purchases.withdrawal_reason` (text null, check in die beiden
  Codes). Owner-Mail zeigt den Grund oben, mit „⚠️ … - Erstattung prüfen“; ohne
  Grund: „Kein Grund angegeben - Widerrufsrecht in der Regel erloschen
  (Verzicht beim Kauf)“. Die Eingangsbestätigung an den Kunden nennt den
  gewählten Grund.

## Nachtrag 2026-12-09: Vollständige Rücknahme bei Erstattung

Owner-Entscheidung nach dem ersten Live-Test (Design gekauft, gesetzt,
widerrufen, erstattet - das Event behielt das Design). Bei jeder vollen
Erstattung nimmt `refundPurchase` alles zurück, was der Kauf gewährt hat
(reine Regel `refundRollback` in `src/lib/checkout.ts`):

- **Design:** Ledger-Zeile weg; kostenlose Events des Käufers mit diesem
  Design bekommen `weiss` (`REFUND_FALLBACK_THEME`), außer der Käufer besitzt
  das Design noch anders (zweiter Kauf, Owner-Freischaltung). Freigeschaltete
  Events behalten es (alle Designs inklusive).
- **Freigeschaltetes / weiteres Event:** Das mit dem Kauf angelegte oder
  freigeschaltete Event wird mit Gästeliste gelöscht - auch beim Upgrade
  eines vorher kostenlosen Events (das kostenlose Event bleibt verbraucht).
  Keine Mail an die Gäste. Unbenutztes Guthaben verschwindet.
- **Ohne GASTZILLA-Hinweis:** `badge_hidden` wird wieder `false`.

AGB § 7 (de/en/ru, TERMS_VERSION 2026-12-09) und die Hilfe-Antwort „refund“
beschreiben das.
