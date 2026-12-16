# Lösch-Hinweis und Wahl „Kostenlos oder Freigeschaltet“ - Kurzentwurf

Stand: 2026-12-16, vom Owner abgestimmt.

## Warum
- Beim Löschen eines Events soll niemand überrascht sein: alle Daten sind
  endgültig weg, und ein gelöschtes kostenloses Event gibt das kostenlose
  Event nicht zurück (das Guthaben in `user_entitlements` bleibt verbraucht).
- Beim ersten (kostenlosen) Event sollen Owner vorher sehen, was kostenlos
  begrenzt ist, und direkt ein freigeschaltetes Event kaufen können.

## Entscheidungen
1. **Lösch-Dialog** (`DeleteEventDialog`, aus „Meine Events“): Satz „alle
   gespeicherten Daten (Gästeliste, Abstimmung, Einstellungen) werden
   unwiderruflich gelöscht“. Bei `plan = "free"`: „Es zählt trotzdem als dein
   kostenloses Event - ein neues kostenloses bekommst du nicht.“ Bei
   `plan = "paid"`: „Die Freischaltung gilt nur für dieses Event und wird
   nicht erstattet.“ (Vorschlag angenommen.)
2. **Vergleichsfenster** (Variante A): eigener Schritt vor dem
   Erstellen-Formular, nur wenn das neue Event kostenlos würde
   (`createPlan === "free"`) und über den Knopf geöffnet wird. Tabelle
   Kostenlos / Freigeschaltet (Preis aus `PRODUCTS.paid_event`):
   gemeinsam Gästeliste, Einladungstext, Passwort, Checkboxen, Farbdesigns;
   nur freigeschaltet: alle Premium-Designs, Termin abstimmen lassen, Termin
   offen lassen, Termin bis 12 statt 3 Monate. „Ohne GASTZILLA-Hinweis“ ist
   kein Teil des freigeschalteten Events.
   Knöpfe: „Kostenlos starten“ → Formular; „Für 2,99 € freischalten“ →
   bestehender Kauf-Ablauf `UnlockDialog kind="credit"` (Stripe: Event wird
   mit der Zahlung angelegt; Guthaben/Dummy wie bisher).
3. **Häkchen „Ohne GASTZILLA-Hinweis“** im Vergleichsfenster (Schritt 2,
   Weg A): ändert den Preis live (2,99 € → 3,98 €). Ein Stripe-Checkout mit
   zwei Posten (bestehende Preise `paid_event` + `no_badge`), ein Kauf-Eintrag
   mit Merker (neue Spalte, Migration). Nach der Zahlung: Event anlegen und
   `badge_hidden = true`. Betragsprüfung = Summe; Bestätigungs-Mail, „Meine
   Käufe“ und Widerruf (erstattet den ganzen Kauf) nennen beide Posten.
   Nur angeboten, wenn wirklich über Stripe bezahlt wird (kein ungenutztes
   Event-Guthaben, kein Dummy-Modus).

## Reihenfolge
Schritt 1 (nur Oberfläche): Punkte 1 und 2. Schritt 2: Punkt 3, getestet im
Stripe-Testmodus.

## Texte
de/en/ru, Englisch und Russisch muttersprachlich geschrieben, nur „-“ als
Strich.
