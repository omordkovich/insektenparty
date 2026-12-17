// Help topics beyond the start-page FAQ (German). Same ids and order in
// help-topics-en.ts and help-topics-ru.ts. Facts only from the app itself -
// see the maintenance note in help-knowledge.ts.
import type { HelpTopicSource } from "./help-knowledge";
import { formatPrice, paymentMethodsText, PRODUCTS } from "./products";

export const HELP_TOPICS_DE: HelpTopicSource[] = [
  {
    id: "sign-up",
    question: "Wie registriere ich mich?",
    answer:
      "Klicke oben auf „Registrieren“. Du kannst dich mit E-Mail-Adresse und Passwort registrieren oder mit „Mit Google fortfahren“. Das Passwort braucht mindestens 10 Zeichen mit Groß- und Kleinbuchstaben, einer Ziffer und einem Sonderzeichen. Bei der Registrierung mit E-Mail bekommst du eine Mail mit einem Bestätigungslink - erst danach ist dein Konto aktiv.",
    inCatalog: false,
  },
  {
    id: "sign-in-problems",
    question: "Ich kann mich nicht anmelden - was tun?",
    answer:
      "Prüfe zuerst, ob du deine E-Mail-Adresse über den Link in der Bestätigungsmail bestätigt hast. Der Link ist 1 Stunde gültig; danach wird eine unbestätigte Registrierung automatisch gelöscht, und du registrierst dich einfach neu. Hast du dein Passwort vergessen, klicke beim Login auf „Passwort vergessen?“. Hast du dich mit Google registriert, melde dich mit „Mit Google fortfahren“ an.",
    inCatalog: true,
  },
  {
    id: "forgot-password",
    question: "Ich habe mein Passwort vergessen.",
    answer:
      "Klicke beim Login auf „Passwort vergessen?“ und gib deine E-Mail-Adresse ein. Ist sie bei uns registriert, bekommst du eine Mail mit einem Link, über den du ein neues Passwort festlegst. Ist der Link abgelaufen oder schon benutzt, fordere einfach einen neuen an.",
    inCatalog: false,
  },
  {
    id: "confirmation-mail",
    question: "Die Bestätigungsmail kommt nicht an.",
    answer:
      "Schau bitte auch im Spam- oder Werbeordner nach. Der Bestätigungslink ist 1 Stunde gültig. Danach wird die unbestätigte Registrierung automatisch gelöscht, und du kannst dich mit derselben E-Mail-Adresse neu registrieren.",
    inCatalog: false,
  },
  {
    id: "create-event",
    question: "Wie erstelle ich ein Event?",
    answer:
      "Melde dich an und klicke auf der Startseite auf „Event erstellen“. Gib einen Namen ein, wähle ein Design, den Termin und die Sprache des Events; auf Wunsch schützt du das Event mit einem Passwort oder begrenzt die Teilnehmerzahl. Dein kostenloses Event braucht ein festes Datum, höchstens 3 Monate im Voraus. Danach landest du auf deiner Event-Seite und kannst den Link teilen.",
    inCatalog: true,
  },
  {
    id: "edit-event",
    question: "Wie bearbeite ich mein Event?",
    answer:
      "Öffne deine Event-Seite - du findest sie auf der Startseite unter „Meine Events“. Überschrift, Begrüßungstext, Ort, Termin und Kontaktangaben bearbeitest du direkt auf der Seite über den Stift. Neben dem Logo findest du mehrere Symbole: Das Bild-Symbol lädt in einem freigeschalteten Event ein eigenes Logo hoch oder löscht es wieder (in einem kostenlosen Event zeigt es dir, wie du es freischaltest). Die Palette wechselt das Design mit einem Klick. Über „Aa“ wählst du in einem freigeschalteten Event eigene Schriften, Schriftgrößen und Farben. Über das Zahnrad änderst du Sprache, Passwort, Teilnehmerzahl und deine Fragen an die Gäste.",
    inCatalog: true,
  },
  {
    id: "delete-event",
    question: "Wie lösche ich ein Event?",
    answer:
      "Auf der Startseite findest du unter „Meine Events“ bei jedem Event einen Button zum Löschen. Nach der Bestätigung werden das Event und die komplette Gästeliste gelöscht - das lässt sich nicht rückgängig machen. Löschst du dein kostenloses Event, gibt es kein neues kostenloses.",
    inCatalog: false,
  },
  {
    id: "add-guests",
    question: "Wie kommen Gäste auf die Gästeliste?",
    answer:
      "Deine Gäste tragen sich selbst ein: Sie öffnen den Einladungslink und sagen zu oder ab, ganz ohne Konto. Begleitpersonen geben sie mit Namen an, sie zählen mit. Hast du in den Event-Einstellungen eigene Fragen angelegt (bis zu fünf Ja/Nein-Fragen, z. B. „Ich esse vegetarisch“), haken deine Gäste dabei an, was zutrifft - in der Gästeliste siehst du das unter „Information“. Du kannst Gäste auch selbst eintragen - über „+ Gast hinzufügen“ in der Gästeliste deiner Event-Seite.",
    inCatalog: true,
  },
  {
    id: "remove-guest",
    question: "Wie ändere oder entferne ich einen Eintrag in der Gästeliste?",
    answer:
      "In der Gästeliste auf der Event-Seite steht neben jedem Eintrag ein Stift zum Bearbeiten und ein Mülleimer zum Löschen. Auch deine Gäste können ihren Eintrag über den Einladungslink ändern oder löschen; du bekommst dann eine E-Mail.",
    inCatalog: false,
  },
  {
    id: "share-link",
    question: "Wie teile ich die Einladung?",
    answer:
      "Am einfachsten über „Einladung erstellen“ unten auf deiner Event-Seite: Titel, Datum, Ort und Link sind schon drin, Anrede, Einleitung und Gruß passt du an. Dann verschickst du die Einladung als Nachricht („Text teilen“ oder „Text kopieren“, auf Handy, Tablet und Mac auch „Als SMS versenden“ - deine SMS-App öffnet sich mit dem fertigen Text, und du wählst die Gäste aus) oder als Bild - eine Einladungskarte im Design deines Events mit QR-Code („Bild teilen“ oder „Bild speichern“, z. B. zum Ausdrucken). Bei einem Event mit Passwort entscheidest du per Haken, ob das Passwort in der Einladung steht. Nur den Link teilst du über das Teilen-Symbol: Auf dem Handy öffnet sich die Teilen-Auswahl deines Geräts, z. B. für WhatsApp, Signal oder Telegram; sonst wählst du aus einer Liste oder kopierst den Link. Über das QR-Symbol daneben zeigst du den QR-Code zur Einladung - zum Scannen vor Ort oder als Bild zum Speichern.",
    inCatalog: true,
  },
  {
    id: "date-poll-how",
    question: "Wie starte ich eine Terminabstimmung?",
    answer:
      "Wähle beim Erstellen oder später unter „Termin bearbeiten“ die Termin-Art „Termin abstimmen lassen“ und gib 2 bis 4 Termine an, Uhrzeit optional. Deine Gäste stimmen über den Link ab. Den Favoriten legst du mit einem Klick fest; die Stimmen werden zu Zu- und Absagen. Die Terminabstimmung ist ein kostenpflichtiges Extra eines freigeschalteten Events.",
    inCatalog: false,
  },
  {
    id: "designs",
    question: "Welche Designs gibt es?",
    answer: (locale) =>
      `Die Farbdesigns sind in jedem Event kostenlos. Dazu gibt es Premium-Designs mit Grafiken: ein einzelnes Premium-Design kostet ${formatPrice(PRODUCTS.theme.priceCents, locale)} und gilt für alle Events deines Kontos, in einem freigeschalteten Event sind alle Designs inklusive. Alle Designs findest du auf der Seite „Designs“; das Design deines Events wechselst du über die Palette neben dem Logo - ein Klick genügt.`,
    inCatalog: false,
  },
  {
    id: "own-logo",
    question: "Wie lade ich ein eigenes Logo für mein Event hoch?",
    answer:
      "Ein eigenes Logo gibt es in einem freigeschalteten Event. Öffne deine Event-Seite und tippe auf das Bild-Symbol neben dem Logo. Wähle ein JPG oder PNG (bis 10 MB), verschiebe und zoome es, bis im Kreis der richtige Ausschnitt zu sehen ist, und bestätige, dass du die Rechte am Bild hast und abgebildete Personen einverstanden sind. Gespeichert wird das Bild höchstens 256 x 256 Pixel groß, Metadaten wie Standortangaben werden entfernt. Das Logo erscheint rund auf deiner Event-Seite und in „Meine Events“ und ist für alle sichtbar, die den Einladungslink kennen. Mit dem Papierkorb-Symbol löschst du es endgültig, dann zeigt dein Event wieder das Logo des Designs; dasselbe passiert, wenn du das Design wechselst. Gäste tippen dafür auf das Logo und wählen in den Event-Infos „Verstoß melden“ - wir prüfen die Meldung und entfernen das Bild, wenn sie berechtigt ist.",
    inCatalog: false,
  },
  {
    id: "report-content",
    question: "Wie melde ich einen Verstoß in einem Event?",
    answer:
      "Tippe auf der Event-Seite auf das Logo und wähle in den Event-Infos „Verstoß melden“. Du gibst an, was betroffen ist (das Logo, sofern das Event ein eigenes zeigt, die Texte, die Gästeliste oder etwas anderes), den Grund (rechtswidrig oder beleidigend, Urheberrecht, Recht am eigenen Bild oder sonstiges), eine kurze Erklärung, deinen Namen und deine E-Mail-Adresse und bestätigst, dass deine Angaben nach bestem Wissen stimmen. Wir prüfen jede Meldung selbst, nichts läuft automatisch. Beim Logo können wir das Bild direkt entfernen; andere Inhalte entfernen wir selbst und markieren die Meldung dann als erledigt, oder wir lehnen sie ab. Du bekommst eine Bestätigung und das Ergebnis per E-Mail. Wird etwas entfernt, erfährt der Veranstalter per E-Mail, was entfernt wurde und warum, kann der Entscheidung per Antwort an info@gastzilla.de widersprechen und natürlich auch den Rechtsweg gehen. Die Meldedaten bleiben gespeichert, bis das Event gelöscht wird. Als Veranstalter siehst du die Meldefunktion nicht in deinem eigenen Event.",
    inCatalog: false,
  },
  {
    id: "buy-extras",
    question: "Was kosten die Extras und wie bezahle ich?",
    answer: (locale) =>
      `Ein freigeschaltetes Event kostet ${formatPrice(PRODUCTS.paid_event.priceCents, locale)} - mit allen Designs, Terminabstimmung, Termin offen lassen, Termin bis 12 Monate im Voraus und eigenen Schriften und Farben und einem eigenen Logo für deine Event-Seite. Ein einzelnes Premium-Design kostet ${formatPrice(PRODUCTS.theme.priceCents, locale)}, eine Event-Seite ohne „made with Gastzilla“-Logo ${formatPrice(PRODUCTS.no_badge.priceCents, locale)}. Kaufen kannst du sie direkt in GASTZILLA: beim Erstellen oder in den Einstellungen deines Events und auf den Design-Seiten.`,
    inCatalog: true,
  },
  {
    id: "payment-methods",
    question: "Welche Zahlungsarten gibt es?",
    answer: (locale) =>
      `Bezahlen kannst du mit ${paymentMethodsText(locale)}. Welche Wallets dir im Bezahlfenster angezeigt werden, hängt von deinem Gerät, deinem Browser und deinem Land ab. Link ist der Bezahldienst von Stripe: Wenn du ihn nutzt, merkt er sich deine Zahlungsdaten für das nächste Mal. Die Zahlung läuft über unseren Zahlungsdienstleister Stripe - deine Kartendaten sieht GASTZILLA nicht, und du brauchst kein eigenes Konto bei Stripe. Nach dem Kauf schickt dir Stripe eine Zahlungsbestätigung per E-Mail; deine Rechnungen findest du unter „Mein Konto“ → „Meine Käufe“. Lastschrift und Kauf auf Rechnung bieten wir derzeit nicht an.`,
    inCatalog: false,
  },
  {
    id: "refund",
    question: "Kann ich einen Kauf widerrufen oder erstattet bekommen?",
    answer:
      "Alle Erweiterungen werden direkt nach der Zahlung freigeschaltet - ein weiteres Event wird sofort angelegt. Weil du beim Kauf zugestimmt hast, dass wir sofort freischalten, erlischt dein Widerrufsrecht damit in der Regel; Einzelheiten stehen in der Widerrufsbelehrung (Seite „Widerruf“ unten auf jeder Seite). Wir prüfen jeden Widerruf. Erstatten wir den Kaufpreis, entfernen wir die Erweiterung wieder: Ein gekauftes Event wird mit Gästeliste gelöscht, ein Premium-Design durch ein kostenloses Farbdesign ersetzt, und das „made with Gastzilla“-Logo erscheint wieder. Einen Widerruf kannst du innerhalb von 14 Tagen nach dem Kauf unter „Mein Konto“ → „Meine Käufe“ → „Vertrag widerrufen“ erklären - dort findest du auch deine Rechnungen. Bei Fragen zu einem Kauf schreib uns an info@gastzilla.de.",
    inCatalog: false,
  },
  {
    id: "language",
    question: "Wie ändere ich die Sprache?",
    answer:
      "Die Sprache der Website wählst du oben über „Sprache“: Deutsch, English oder Русский. Die Sprache deiner Event-Seite stellst du beim Erstellen oder in den Event-Einstellungen unter „Sprache des Events“ ein - deine Gäste sehen die Seite dann in dieser Sprache. Was du selbst schreibst, wird nicht übersetzt.",
    inCatalog: false,
  },
  {
    id: "delete-account",
    question: "Wie lösche ich mein Konto?",
    answer:
      "Öffne oben „Mein Konto“ und klicke auf „Konto löschen“, dann auf „Konto endgültig löschen“. Dabei werden dein Login, alle deine Events, alle Gästelisten sowie freigeschaltete Designs und Event-Guthaben gelöscht. Das kann nicht rückgängig gemacht werden, und die Einladungslinks funktionieren danach nicht mehr.",
    inCatalog: true,
  },
  {
    id: "privacy-data",
    question: "Was passiert mit meinen Daten?",
    answer:
      "GASTZILLA ist werbefrei, setzt keine Tracking-Cookies ein und speichert die Daten auf Servern in der EU. Ausnahme: Freitext-Fragen, die angemeldete Nutzer hier im Hilfe-Chat stellen, beantwortet eine KI von Cloudflare, gegebenenfalls außerhalb der EU; gespeichert werden sie nicht. Event-Seiten erscheinen nicht in Suchmaschinen. Alle Details stehen in der Datenschutzerklärung.",
    inCatalog: false,
  },
  {
    id: "contact",
    question: "Wie erreiche ich euch?",
    answer: "Schreib uns eine E-Mail an info@gastzilla.de - wir helfen dir gern weiter.",
    inCatalog: false,
  },
];
