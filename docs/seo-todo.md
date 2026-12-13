# SEO & KI-Sichtbarkeit – To-do

Stand: 2026-12-09

## Erledigt (im Code)

- [x] Strukturierte Daten auf der Startseite: Organization, WebSite, WebApplication (mit Funktionsliste) und FAQPage (`src/lib/structured-data.ts`)
- [x] FAQ in eine gemeinsame Quelle ausgelagert (`src/lib/faq.ts`), damit Startseite, Schema und llms.txt immer gleich sind
- [x] `/llms.txt` für KI-Assistenten (`src/app/llms.txt/route.ts`)
- [x] App-Icons für Google-Suche und Homescreen: `src/app/icon.png` (512 px), `src/app/apple-icon.png` (180 px)
- [x] Deutsche 404-Seite (`src/app/not-found.tsx`)
- [x] Sitemap mit `lastModified` – **bei Textänderungen das Datum in `src/app/sitemap.ts` anpassen**
- [x] Footer-Links als `<nav>` (Landmark für Screenreader und Crawler)
- [x] `/sitemap.xml` und `/llms.txt` bleiben auch im Wartungsmodus erreichbar
- [x] H1, Seitentitel und Vorschaubild: „Online-Einladung & Gästeliste kostenlos erstellen“
- [x] Anlass-Seiten: Vorlage `/einladung/<slug>`, Übersicht `/einladung`, Abschnitt „Für jeden Anlass“ auf der Startseite, Sitemap, llms.txt, Schema (WebPage, BreadcrumbList, FAQPage) – 28 Anlässe: Kindergeburtstag, Spielverabredung, Einschulung & Schulstart, Kita- & Schulfeste, Abifeier & Abiball, Geburtstag, Hochzeit, Junggesellenabschied, Babyparty & Gender Reveal, Taufe & Kommunion, Trauerfeier & Beerdigung, Firmenfeier, Grillparty & Gartenfest, Karneval, Oktoberfest, Halloweenparty, Advent & Weihnachtsmarkt, Familienfest & Feiertage, Silvester, Mottoparty, Gruppenreise & Vereinsfahrt, Kultur, Proben & Auftritte, Ausgehen, Sport zusammen, Tabletop & Brettspiele, Gaming & LAN-Party; jede Seite mit Einladungstext-Vorlage zum Kopieren und eigenen, anlass-spezifischen FAQ und Vorteilen (keine Doppelungen) – **neue Anlässe = ein Eintrag in `src/lib/occasions.ts`**

- [x] Terminabstimmung (2026-10-09): eigene Seite `/einladung/terminabstimmung` für „Termin abstimmen“, „Terminumfrage“, „gemeinsamen Termin finden“ (Titel, Beschreibung, FAQ-Schema); Start-FAQ, Funktionsliste, Meta-Beschreibung der Startseite, llms.txt und die Anlass-Seiten JGA, Familienfest, Gruppenreise, Kultur, Proben, Ausgehen, Sport, Tabletop, Gaming, Firmenfeier ergänzt
- [x] Terminbestätigung zum Teilen (2026-10-09): Start-FAQ, Funktionsliste, Vorteil „Teilen, wo deine Gäste sind“, llms.txt und `/einladung/terminabstimmung` (Beschreibung, Einleitung, Vorteil, neue FAQ „Wie teile ich allen den festgelegten Termin mit?“)

- [x] GEO-Ausbau (2026-10-14): Vergleichsseite `/vergleich` („WhatsApp-Umfrage, Doodle oder GASTZILLA?“, FAQ aus echten Suchanfragen wie „doodle einladung erstellen kostenlos“, „wie terminumfrage whatsapp“) – Inhalt in `src/lib/comparison.ts`, verlinkt von der Anlass-Übersicht `/einladung`, „Über uns“, llms.txt, Sitemap; Liste „Was GASTZILLA nicht kann“ (`LIMITATIONS` in `src/lib/structured-data.ts`) auf `/vergleich` und in llms.txt; sichtbares „Aktualisiert am“ auf Anlass-Seiten, `/vergleich` und „Über uns“; AboutPage-Schema + Kontakt auf „Über uns“; falsche Funktionsangabe „Designs für verschiedene Anlässe“ korrigiert

- [x] Design-Formulierung (2026-10-22): überall „Designs für jeden Anlass – Farbdesigns kostenlos, dazu kostenpflichtige Premium-Designs“; keine einzelnen Design- oder Farbnamen und keine Anzahl mehr (Funktionsliste, Start-FAQ, llms.txt, `/vergleich`, Anlass-FAQ Karneval, Oktoberfest, Halloween, Mottoparty, Trauerfeier); „Keine Designs für bestimmte Anlässe“ aus „Was GASTZILLA nicht kann“ entfernt. **Live erst nach dem nächsten Deploy** – `gastzilla.de/llms.txt` zeigt bis dahin noch „Acht Farbdesigns …“

- [x] Free-Event & automatische Löschung (2026-11-02): Start-FAQ „Ist GASTZILLA kostenlos?“ (ein kostenloses Event pro Konto, einmalig, fester Termin ≤ 3 Monate; Terminabstimmung, offener Termin, Termin bis 12 Monate, ohne GASTZILLA-Hinweis = kostenpflichtige Extras) und neue Start-FAQ „Wie lange bleibt mein Event gespeichert?“; Hinweis in der Start-FAQ zur Terminabstimmung; Funktionsliste (Terminabstimmung als Extra, neue Zeile „Datensparsam …“); Startseiten-Hero; llms.txt „Preise“; `/vergleich` (Hinweis + FAQ „… Terminabstimmung kostenlos …“); Anlass-Seiten Terminabstimmung (Meta-Beschreibung ohne „kostenlos“, FAQ „Ist die Terminabstimmung kostenlos?“ statt der Uhrzeit-Frage), Hochzeit, Proben, Sport. Keine Preise genannt (Zahlung in Testphase). Für Preis-Fragen lieferte die Autovervollständigung keine Daten (Netz) → nach dem Livegang mit Search-Console-Anfragen nachschärfen

- [x] Anlass-Seiten auf Englisch (2026-11-14): alle 28 Anlässe unter `/en/invitations/<slug>` (Übersicht `/en/invitations`) mit englischen URLs (`src/lib/occasion-slugs.ts`), Texten in `src/lib/occasions-en.ts` (britisches Englisch, FAQ aus englischer Google-Autovervollständigung, `hl=en&gl=gb`), hreflang-Paaren de↔en (Seiten-Metadaten + Sitemap), Schema mit `inLanguage: en`, eigenem englischem Abschnitt in llms.txt; die Sprachauswahl springt auf denselben Anlass in der anderen Sprache. Die englische Vergleichsseite `/en/vergleich` bleibt deutsch (noindex) – die englische Anlass-Übersicht verlinkt sie deshalb nicht. **Neue Anlässe brauchen jetzt drei Einträge: `occasions.ts` (de), `occasions-en.ts` (en), `occasion-slugs.ts` (URLs)** – die Tests prüfen, dass beide Sprachen dieselben Anlässe haben

- [x] Bewertungs-Banner (2026-11-19): Startseite (de/en/ru) zeigt unten „Was Gastgeber sagen“ – Texte im Server-HTML; bis zur ersten freigegebenen Bewertung 6 als „(Beispiele)“ gekennzeichnete Beispieltexte (danach alle freigegebenen Bewertungen aller Sprachen, jede im Originaltext mit `lang`, auf jeder Sprachversion gleich) (`src/lib/example-reviews.ts`: je zwei auf Deutsch, Englisch, Russisch, jedes nur einmal und nie übersetzt – auf jeder Sprachversion gleich; nur echte Funktionen). Echte Bewertungen kommen per Feedback-Mail nach dem Event und werden von Hand freigegeben. **Kein Review-/AggregateRating-JSON-LD** (selbst gesammelte Bewertungen, Google zeigt dafür keine Sterne; Beispiele dürfen nie ins Schema). Sobald es genug echte Bewertungen gibt: in llms.txt / „Über uns“ zitieren erwägen
- [x] Bewertungsseite `/bewertungen` (+ `/en/…`, `/ru/…`, 2026-11-19): alle freigegebenen Bewertungen, neueste zuerst, mit Datum; Button „Alle Bewertungen ansehen“ unter dem Banner; llms.txt-Link. Solange es keine echte Bewertung gibt: Beispiele + `noindex` und nicht in der Sitemap (Sitemap prüft stündlich). JSON-LD nur WebPage, kein Review-Schema. Offen: Pfad ist in allen Sprachen `/bewertungen` (wie Rechtstexte) – bei Bedarf übersetzte Pfade (`/en/reviews`) mit Weiterleitung; ab vielen Bewertungen Seitenumbruch statt Limit 200
- [x] Design-Seiten (2026-11-20): jedes Premium-Design (alle mit Grafiken, 33 Stück) hat eine Seite im eigenen Design unter `/designs/<slug>`, `/en/designs/<slug>`, `/ru/dizajny/<slug>` mit Beschreibung (aus den Grafiken geschrieben), „Passt zu“-Links auf Anlass-Seiten und beiden Kaufwegen mit Preis; Übersicht `/designs` (Footer-Link, Karte auf der Anlass-Übersicht), Sitemap mit hreflang, llms.txt-Abschnitt „Designs“ + Preise, JSON-LD WebPage/BreadcrumbList bzw. CollectionPage. Die Autovervollständigung lieferte für Motiv-Suchen („einladung kindergeburtstag piraten“, „halloween einladung“) kaum deutsche Daten → Titel nach dem Livegang mit Search-Console-Anfragen nachschärfen
- [x] Farbdesign-Seiten (2026-11-20): auch die 8 kostenlosen Farbdesigns haben je eine Seite (`/designs/weiss`, `/en/designs/white`, `/ru/dizajny/belyy` …) mit „Kostenlos – in jedem Event“; die Übersicht zeigt sie als eigene Gruppe vor den Premium-Designs; Anlass-Seiten schlagen sie unter „Passende Designs“ mit Hinweis „Kostenlos“ vor (z. B. Weiß und Schwarz bei der Trauerfeier, Blau beim Oktoberfest)

- [x] KI-Agenten-Katalog (ARD): `/.well-known/ard.json` + `/.well-known/ai-catalog.json` mit `llms.txt` als Eintrag, auch im Wartungsmodus erreichbar (PageSpeed „Auffindbarkeit von KI-Agenten“) – weitere Einträge, sobald es WebMCP-/MCP-Werkzeuge gibt

- [x] Alles übersetzt (2026-12-07): „Über uns“ und der Vergleich `/vergleich` gibt es in jeder Sprache (hreflang, Sitemap, AboutPage-/WebPage-/FAQPage-Schema in der Sprache, llms.txt); der Hinweis „nur auf Deutsch“ ist entfernt. FAQ des Vergleichs aus echten Suchanfragen je Sprache (en: „how to do date poll on whatsapp“, „what is a free doodle alternative“, „how to rsvp via whatsapp“; ru: „можно ли сделать опрос в ватсапе“, „можно ли редактировать опрос в ватсапе“). Lange Gedankenstriche in allen Texten durch „-“ ersetzt (`src/no-long-dash.test.ts`).

- [x] Indexierungs-Check (2026-12-09): Live-Seite als Googlebot geprüft - alle 249 Sitemap-Adressen liefern 200, keine hat `noindex`, jede hat ein Canonical auf sich selbst, hreflang de/en/ru stimmt, robots.txt sperrt nur `/api/` und `/auth/`, Schema (Organization mit Logo, WebSite, WebApplication, FAQPage) vollständig. Ergebnis: technisch nichts, was Google aussperrt - in der Websuche erscheint gastzilla.de aber noch gar nicht, d. h. die Domain ist (noch) nicht entdeckt/indexiert → Search Console + Sitemap einreichen ist der entscheidende Schritt
- [x] Bestätigungs-Tags (2026-12-09): `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION`, `YANDEX_VERIFICATION` (Vercel) → `<meta>`-Tags auf jeder Seite (`src/lib/search-engines.ts`, `src/app/layout.tsx`); Alternative zum DNS-Eintrag
- [x] IndexNow (2026-12-09): `INDEXNOW_KEY` (Vercel) → `/indexnow-key.txt` (auch im Wartungsmodus erreichbar); `npx tsx scripts/indexnow-submit.mts` meldet alle Sitemap-Adressen an Bing/Yandex - nach jedem Deploy mit neuen Seiten ausführen. Google nimmt IndexNow nicht an
- [x] Checkboxen für Gäste (2026-12-13): Startseiten-FAQ „Kann ich abfragen, wer schon bezahlt hat oder mit dem Auto kommt?“ (de/en/ru, FAQPage + llms.txt + Hilfe-Chat), Zeile in `FEATURES`, Startseiten-Vorteil, Punkt im Vergleich, Hinweis in den Bezahl-FAQs von Abiball, JGA und Gruppenreise. Recherche: Google-Vorschläge zu „gästeliste bezahlt“, „wer hat bezahlt liste“, „gästeliste abhaken“ u. ä. liefern nichts - Frage nach dem häufigsten Anwendungsfall formuliert; nach dem Indexieren in der Search Console prüfen, welche Suchanfragen dazu wirklich kommen

- [x] Neue Positionierung der Startseite (2026-12-13, Entscheidung des Inhabers): Design und Individualität vorn - Unterzeile „Schön wie dein Fest. Einfach wie eine Nachricht.“, neue Einleitung, vier Vorteile (Design passend zum Anlass, einfach statt überladen, eigene Fragen an die Gäste, Teilen), neuer Abschnitt „Warum GASTZILLA?“ (Gruppenchat-Umfrage, Terminplaner, Design-Einladungskarten - nur als Kategorien, nie mit Markennamen; Link auf `/vergleich`), Seitenbeschreibung (`SITE_DESCRIPTIONS`), Funktionsliste (Designs an zweiter Stelle), llms.txt, Vergleichsseite (Design-Punkt nach oben, Einleitungssatz) - je de/en/ru. H1 bleibt wegen des Rankings. Die Checkbox-Funktion heißt überall „eigene Fragen an deine Gäste“ (Ja/Nein-Fragen, Beispiele Essenswunsch/Übernachtung/Kinder statt „bezahlt / mit dem Auto“) - FAQ, Event-Dialog, Fehlermeldungen, Hilfe, Schema; `src/lib/landing-copy.test.ts`. Anlass-Seiten (2026-12-13): jede Einleitung mit passenden Designs hat einen Satz zur Stimmung des Designs (ohne Design-Namen, passend zu den zugeordneten Designs), „eigene Checkbox“ → „eigene Frage“, `updated` neu - `src/lib/occasions-copy.test.ts`. Offen: nach 4-6 Wochen in der Search Console prüfen, ob sich Klickrate der Startseite ändert

## Du selbst (Dashboards & Konten)

- [x] **Datenbank-Migration Event-Adressen, Schritt 1** – eingespielt am 2026-10-07
- [ ] **Schritt 2 nach dem Deploy** – `supabase/migrations/2026-10-07-2-event-slug-key-not-null.sql` ausführen
- [x] **Wartungsmodus beendet** (geprüft 2026-12-09: Startseite liefert 200)
- [x] **Vercel → Domains → www.gastzilla.de**: Weiterleitung auf **308 (permanent)** umgestellt (geprüft 2026-12-09)
- [x] **Google Search Console** (2026-12-09): Domain-Property `gastzilla.de`, bestätigt per DNS-TXT-Eintrag bei Strato (`google-site-verification=...` - **nicht löschen**, sonst verfällt die Bestätigung); Sitemap eingereicht (Status zuerst „Konnte nicht abgerufen werden“, bei neuen Properties üblich - in ein paar Tagen prüfen); Indexierung beantragt für `/`, `/einladung`, `/en`, `/ru`. Befund: `/`, `/en`, `/ru` waren schon „Gefunden - zurzeit nicht indexiert“ (über die Sitemap entdeckt, nur noch nicht gecrawlt), `/einladung` war Google noch unbekannt
- [x] Stand 2026-12-09 abends: Sitemap „Erfolgreich“, 249 Seiten erkannt; `/`, `/einladung`, `/en`, `/ru` laut URL-Prüfung „URL ist auf Google - Seite ist indexiert“. Dass sie in der normalen Suche erscheinen, kann noch Stunden bis wenige Tage dauern; Platzierungen für allgemeine Begriffe („online einladung erstellen“) brauchen Wochen bis Monate
- [ ] In ~1 Woche: Search Console → Seiten / Sitemaps prüfen (Sitemap „Erfolgreich“? wie viele Seiten indexiert?); bei Bedarf weitere wichtige Seiten (z. B. `/einladung/kindergeburtstag`, `/einladung/hochzeit`, `/designs`) einzeln beantragen (max. ~10 Anträge pro Tag)
- [x] **Bing Webmaster Tools** (2026-12-09): aus der Search Console importiert (Google-Konto, Lesezugriff auf Search-Console-Daten), Sitemap eingereicht (Status „Processing“), per „URL Submission“ 100 wichtigste Adressen eingereicht (Startseiten, Anlass-Übersichten, alle 84 Anlass-Seiten de/en/ru, Designs-Übersicht, Vergleich, Über uns, Hilfe; Kontingent 100/Tag). Bing ist die Datenbasis von ChatGPT-Suche und Copilot
- [ ] Nach dem nächsten Deploy: `INDEXNOW_KEY` in Vercel setzen, `npx tsx scripts/indexnow-submit.mts` - meldet alle Sitemap-Adressen (auch die Design-Seiten, die nicht unter den 100 waren)
- [ ] **Yandex Webmaster** (russische Seiten): Seite hinzufügen (`YANDEX_VERIFICATION`), Sitemap einreichen
- [ ] Nach dem Livegang testen:
  - [Rich Results Test](https://search.google.com/test/rich-results) mit `https://gastzilla.de`
  - [Schema Validator](https://validator.schema.org/)
  - [PageSpeed Insights](https://pagespeed.web.dev/) (Core Web Vitals, mobil)
- [ ] Prüfen, dass im Vercel-Firewall kein „AI Bots“-Block aktiviert wird (aktuell kommen GPTBot, ClaudeBot, PerplexityBot durch)

## Offene Entscheidungen (mit mir abstimmen)

- [x] Instagram @gastzilla (2026-10-14): `INSTAGRAM_URL` in `src/lib/site.ts` → `sameAs` im Organization-Schema, Footer-Links (alle Seiten inkl. Event-Seiten), „Über uns“, llms.txt, Wartungsseite. Weitere Profile (LinkedIn, …) genauso ergänzen
- [ ] Screenshot einer Beispiel-Einladung → als `screenshot` ins Schema und auf die Startseite
- [ ] Seite `/preise`, sobald das Bezahlmodell steht (Stripe ist pausiert)
- [ ] Design-Seiten: `Product`/`Offer`-Schema (Preis EUR) ergänzen, sobald echte Zahlung live ist – bis dahin bewusst nur `WebPage`
- [ ] Design-Seiten: englische und russische Texte gegenlesen lassen; nach dem Livegang prüfen, ob Motiv-Suchen („pirate party invitation“, „приглашение на хэллоуин“) die Seiten finden
- [ ] Nach 2–3 Monaten Search Console: ranken zwei Anlass-Seiten auf dieselben Begriffe → zusammenlegen + Weiterleitung
- [ ] FAQ der Anlass-Seiten: basieren seit 2026-10-08 auf echten Google-Suchanfragen (Autovervollständigung). Für Kultur, Proben, Advent, Halloween, Sport gab es kaum Daten → nach dem Livegang mit echten Suchanfragen aus der Search Console nachschärfen; jährlich wiederholen
- [ ] „Über uns“: persönliche Geschichte ergänzen (warum gebaut, seit wann, für wen) – nur mit echten Angaben von dir
- [ ] `/vergleich`: Angaben zu WhatsApp/Doodle jährlich prüfen (Stand-Hinweis auf der Seite), nach dem Livegang Suchanfragen aus der Search Console einarbeiten
- [ ] Nach dem Livegang mit echten Daten: anonymisierte Kennzahlen (z. B. typische Zusagequote, wie früh eingeladen wird) als zitierbare Quelle – nur nach Datenschutz-Check, nie geschätzt
- [ ] Englische Anlass-Seiten: Texte von einer englischsprachigen Person gegenlesen lassen; nach dem Livegang in der Search Console (Land UK/US) prüfen, für welche Begriffe sie erscheinen, und FAQ/Titel nachschärfen. Für „back to school party“, „school summer fair“, „theme party“, „christmas market trip“ und „board game night“ lieferte die englische Autovervollständigung kaum Fragen
- [ ] Nach dem Livegang in der Search Console beobachten, ob `/einladung/terminabstimmung` für „Termin abstimmen“ / „Terminumfrage“ erscheint; ggf. Titel und FAQ an die echten Suchanfragen anpassen

## Außerhalb der Seite (für KI-Empfehlungen am wichtigsten)

KI-Assistenten empfehlen vor allem, was anderswo erwähnt wird.

- [ ] Eintrag in Verzeichnissen und Produktlisten (z. B. Product Hunt, alternativeTo, deutsche Tool-Listen)
- [ ] Erwähnungen in Eltern-, Hochzeits- und Event-Blogs, Foren, Reddit (r/de, Eltern-Communities)
- [ ] Weitere Social-Media-Profile anlegen; im Instagram-Profil gastzilla.de als Link eintragen (Verknüpfung in beide Richtungen)
- [ ] Nach den ersten Nutzern: echte Bewertungen sammeln (z. B. Trustpilot) – **keine** erfundenen Bewertungen ins Schema

## Russisch (2026-11-14)

- [ ] Russische Texte von einer Muttersprachlerin / einem Muttersprachler gegenlesen lassen: `messages/ru.json`, `src/lib/occasions-ru.ts`, `src/components/legal/*Ru.tsx` (Rechtstexte: Übersetzung, verbindlich bleibt Deutsch), dazu „Über uns“ (`aboutPage` in `messages/ru.json`) und der Vergleich (`src/lib/comparison-ru.ts`).
- [ ] Dünne Suchdaten (Google-Vorschläge hl=ru, gl=ru und gl=de lieferten dasselbe): Halloween, Spielverabredung, Gruppenreise, Kultur, Proben, Ausgehen, Sport, Brettspiele, Gaming, Terminabstimmung – FAQ dort aus allgemeinen Planungsfragen. Später mit Yandex Wordstat / Yandex-Suggest nachschärfen.
- [ ] Slugs sind lateinisch transkribiert (`/ru/priglasheniya/svadba`). Nach dem Livegang nicht mehr ändern.
