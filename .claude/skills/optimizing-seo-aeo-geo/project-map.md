# GASTZILLA - SEO map and verified facts

## Where things live

| Concern | File |
|---|---|
| Occasion pages (data for page, hub, sitemap, llms.txt, JSON-LD, OG) | German `src/lib/occasions.ts`, English `src/lib/occasions-en.ts`, Russian `src/lib/occasions-ru.ts` (same ids, same order; Russian FAQ research: `scripts/suggest_ru.py`), URLs per language `src/lib/occasion-slugs.ts` (`/einladung/<slug>`, `/en/invitations/<slug>`, `/ru/priglasheniya/<slug>`); `occasions.test.ts` enforces limits and that both languages match |
| Occasion page / hub / OG image | Shared views + metadata `src/components/OccasionPages.tsx`; one generic route for every language `src/app/[locale]/[section]/...` (+ `[slug]/opengraph-image.tsx`); the section name per language comes from `OCCASION_SECTION` |
| Start page copy, benefits, chips | `src/components/LandingContent.tsx`, `src/components/HowItWorks.tsx` |
| Start page FAQ (also schema + llms.txt) | `src/lib/faq.ts` |
| Title/description/canonical/OG helper | `src/lib/page-metadata.ts` (`pageMetadata()`) |
| JSON-LD (Organization, WebSite, WebApplication, FAQPage, WebPage, BreadcrumbList, CollectionPage, AboutPage) + `FEATURES` + `LIMITATIONS` (what it can't do) | `src/lib/structured-data.ts` |
| Comparison page WhatsApp-Umfrage / Doodle / GASTZILLA | `src/lib/comparison.ts` (content + `updated`), `src/app/vergleich/page.tsx` |
| Visible "Aktualisiert am" date | `src/components/UpdatedDate.tsx` (occasion pages, /vergleich, /about; about date = `ABOUT_UPDATED` in `src/lib/site.ts`) |
| Sitemap + lastModified dates | `src/app/sitemap.ts` (bump dates by hand) |
| AI summary | `src/app/llms.txt/route.ts` |
| AI-agent discovery manifest (ARD) at `/.well-known/ard.json` + predecessor `/.well-known/ai-catalog.json` (PageSpeed checks it) | `src/lib/ard.ts` (entries), `src/app/.well-known/*/route.ts`; both paths in `maintenance.ts` ALWAYS_REACHABLE |
| robots | `src/app/robots.ts` |
| Event pages (noindex) | `src/app/event/[slug]/layout.tsx` |
| Maintenance (what stays reachable) | `src/lib/maintenance.ts` |
| Site constants (URL, name, description) | `src/lib/site.ts` |
| Design pages (texts, slugs, occasions) | `src/lib/designs.ts`, `designs-de/-en/-ru.ts`, `design-slugs.ts` |
| Open SEO tasks | `docs/seo-todo.md` |

## Verified features (may be claimed)
Gäste sagen per Link zu oder ab - ohne Konto/App · Begleitpersonen mit Namen, mitgezählt · Teilnehmerzahl optional begrenzbar (Begleitpersonen zählen mit; ist alles voll, sind nur noch Absagen möglich - auch für den Gastgeber) · Ankunftszeit (Pflicht) + „bleibe bis“ (optional) · Mitbringsel-Eintrag, für alle sichtbar · Nachricht zur Zusage (für Link-Inhaber sichtbar) · bis zu 5 eigene Checkboxen für Gäste, vom Owner benannt (z. B. „Bereits bezahlt“), Gäste haken sie selbst an, sichtbar unter „Information“ in der Gästeliste für alle Link-Inhaber - nur ein Vermerk, GASTZILLA sammelt kein Geld ein · Gäste ändern/löschen ihren Eintrag · E-Mail an den Gastgeber bei neuer Zusage, Änderung, Löschung · Teilen per WhatsApp, SMS, Signal, Telegram, E-Mail, Link kopieren · Einladung „Als SMS versenden“ (nur Handy/Tablet/Mac): öffnet die eigene SMS-App mit fertigem Text + Link, Gastgeber wählt Empfänger und sendet von eigener Nummer - GASTZILLA verschickt keine SMS, kennt keine Nummern · Termin in Kalender (nur mit Datum + Uhrzeit) · Zeitraum über mehrere Tage · Passwortschutz der Event-Seite · Terminabstimmung (kostenpflichtiges Extra) · „Einladung erstellen“ (nur Owner, solange das Event nicht vorbei ist): Formulierungen anpassbar, Versand als Nachricht (Text teilen/kopieren, mit Link) oder als Bild = Einladungskarte im Design des Events mit QR-Code statt Link (teilen/speichern, druckbar); bei Passwort-Events Haken „Passwort in der Einladung zeigen“ · QR-Code zur Einladung für jedes Event (QR-Symbol im Event-Footer, für alle sichtbar, als Bild speicherbar) · Termin-steht-fest-Text nach einer Abstimmung · Farbdesigns kostenlos; kostenpflichtige Premium-Designs · 1 Event pro Konto kostenlos, einmalig, nur mit festem Termin ≤ 3 Monate nach dem Erstellen; Terminabstimmung, offener Termin, Termin bis 12 Monate, eigene Schriften (12 Schriftarten), Schriftgrößen und Haupt-/Textfarbe (Farbkreis) für die Event-Seite, Event-Seite ohne GASTZILLA-Hinweis = kostenpflichtige Extras; Preise dürfen genannt werden (Owner-Entscheidung 2026-11-20: freigeschaltetes Event 2,99 €, einzelnes Premium-Design 0,99 €, ohne Hinweis 0,99 € - immer aus `PRODUCTS`/`formatPrice`); Bezahlung live seit 2026-12 über Stripe Checkout (Karte, PayPal, Apple Pay, Google Pay, Link, Amazon Pay - keine Klarna/SEPA), weitere Events können dazugekauft werden; Zahlungsarten nur nennen, wenn nötig · automatische Löschung 90 Tage nach dem Stichtag, Einladungslink ab Stichtag + 30 Tage „abgelaufen“, Löschhinweis-Mail 7 Tage vorher · werbefrei, keine Tracking-Cookies, Daten in der EU gespeichert (nicht pauschal „Server in der EU“: Freitext-Fragen angemeldeter Nutzer im Hilfe-Chat beantwortet Cloudflare Workers AI, ggf. außerhalb der EU, ohne Speicherung - Owner-Entscheidung 2026-11-27) · Event-Seiten nicht in Suchmaschinen · Hilfe-Seite `/hilfe` mit Hilfe-Chat (Wissensbasis `src/lib/help-knowledge.ts` + `help-topics-*.ts`).

**Not available (never imply):** Tickets, Bezahlung durch Gäste, Kostenteilung, Tisch- oder Escape-Room-Reservierung, Sitzplan, Teams, wiederkehrende Termine, Erinnerungen/Benachrichtigungen an Gäste.

**Designs** (owner's decisions 2026-10-22, updated 2026-11-20):
- Frame as „Designs für jeden Anlass“ / „im passenden Design“: Farbdesigns kostenlos, dazu „kostenpflichtige Premium-Designs“ (= every design with side/floating graphics).
- Individual designs - premium and the free colour designs - are named **only** on the design pages (`/designs/<slug>`, `/en/designs/…`, `/ru/dizajny/…`, texts in `src/lib/designs-de.ts`/`-en.ts`/`-ru.ts`), on the designs overview and in the „Passende Designs“ links of the occasion pages. Everywhere else: never name individual designs or colours and never state how many there are, so copy survives when designs change.
- Design-page texts describe what the graphics really show (look at them) - no invented motifs.
- No „bald“ for Premium-Designs; never list designs as a limitation.

Re-verify in code before relying on a feature that may have changed (`src/components/GuestModal.tsx`, `src/services/*`).

## Icons
Occasion icons: monoline, single colour #2f7d4a, outline only, 256×256 transparent WebP on Cloudinary folder `icons`, public_id = occasion id; versioned URL via `src/lib/occasion-icons.ts`.
Generate several at once as a 3×3 sheet (same prompt style, white background) so stroke width matches; cut, key out white, recolour, centre with 20 px padding (sharp is installed). Check median stroke ≈ 8 px at 256 px - a single-icon generation usually comes out thinner and must be thickened. Shown via CSS mask (`OccasionIcon`), so colour comes from `--leaf`.

## AEO/GEO beyond the page
`llms.txt` and JSON-LD describe content; off-site mentions (directories, blogs, forums) drive AI recommendations most. The ARD manifest (`ard.json` / `ai-catalog.json`) currently lists only `llms.txt`; add an entry per real agent tool (WebMCP, MCP server) once one exists. Identifier format `urn:air:gastzilla.de:<name>`, 2-5 `representativeQueries`.
