# "Verstoß melden" für alle Inhalte - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Das vorhandene "Bild melden" wird zu "Verstoß melden": Gäste melden auf der Event-Info-Seite Logo, Event-Texte, Gästeliste oder Sonstiges; Nicht-Logo-Meldungen schließt der Admin mit "Erledigt" oder "Ablehnen".

**Architecture:** Neue Spalte `logo_reports.target`; `logo_url` nur noch bei `target = 'logo'`. Validierung, Service, Mails und Moderationsseite verzweigen nach Ziel; Logo-Meldungen behalten ihren bisherigen Ablauf (claim-first + Compare-and-Set). Namen `logo_reports` / `logo-report-*` bleiben.

**Tech Stack:** Next.js 16 App Router, React 19, next-intl, Drizzle + Supabase Postgres, zod, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-event-logo-upload-design.md`, Abschnitt "Nachtrag 2026-12-17: Verstoß melden für alle Inhalte" (plus "Bild melden (Art. 16/17 DSA)").

## Global Constraints

- **Keine Commits, kein git add** - der Nutzer committet selbst.
- Keine Datenbank anfassen (Migration nur als Datei); keinen Dev-Server, keinen Build.
- Ziele exakt: `logo`, `texts`, `guests`, `other`. Gründe unverändert: `illegal`, `copyright`, `personal_rights`, `other`.
- Nicht-Logo-Meldungen: nur "Erledigt - Inhalt entfernt" (Status `removed`) oder "Ablehnen" (`rejected`), claim-first, nie automatisches Löschen.
- Logo-Meldungen: Verhalten exakt wie bisher.
- Eine offene Meldung pro Event, E-Mail (lower) und Ziel.
- Admin-Mail und Moderationsseite nur Deutsch; sonstige Texte de/en/ru, en/ru nativ; nur "-" als Strich.
- Rechtstexte in allen drei Sprachen gleichzeitig, `legal-parity.test.ts` grün; Versionen NICHT ändern (setzt der Nutzer).
- Öffentliche Hilfetexte: Skill `optimizing-seo-aeo-geo` laden.

## Review Focus

1. `target: "logo"` bei Event ohne angezeigtes eigenes Logo (kostenlos oder keins) → 404 `logoReportNoLogo`, nichts gespeichert (Task 1).
2. Client schickt bei `target: "texts"` eine `logoUrl` mit → wird ignoriert, gespeichert wird `null` (Task 1).
3. `action: "resolve"` auf eine Logo-Meldung oder `"remove"` auf eine Text-Meldung → 400, Status bleibt `open` (Task 2).
4. Dieselbe E-Mail meldet Logo und Texte desselben Events gleichzeitig → beides ok; Texte zweimal → 409 (Task 1, Migration-Index).
5. Kostenloses Event ohne Logo: Info-Seite zeigt "Verstoß melden" ohne Logo-Option; Owner sieht keinen Link (Task 3).

---

### Task 1: Ziel speichern (Migration, Validierung, Einreichen, Admin-Mail)

**Files:**
- Create: `supabase/migrations/2026-12-17-content-reports.sql`
- Modify: `src/db/schema.ts` (`logoReports`), `src/lib/event-logo.ts`, `src/lib/validation.ts` (`logoReportSchema`), `src/repositories/logo-report-repository.ts` (`NewLogoReport`), `src/services/logo-report-service.ts` (`submitLogoReport`, `sendAdminMail`), `src/lib/logo-report-mails.ts` (Admin- und Eingangs-Mail), `messages/{de,en,ru}.json`
- Test: `src/lib/validation.test.ts` (oder vorhandene Validierungstests), `src/services/logo-report-service.test.ts`, `src/lib/logo-report-mails.test.ts`

**Interfaces:**
- Produces:
  - Migration: `alter table public.logo_reports add column target text not null default 'logo' check (target in ('logo','texts','guests','other'))`; `alter column logo_url drop not null`; `add constraint logo_reports_logo_url_matches_target check ((target = 'logo') = (logo_url is not null))`; `drop index logo_reports_open_unique`; `create unique index logo_reports_open_unique on public.logo_reports (event_id, lower(reporter_email), target) where status = 'open'`. Kopfkommentar mit "REIHENFOLGE: vor dem Deploy" und Hinweis, dass die Tabelle trotz Namen alle Meldungen enthält.
  - `src/lib/event-logo.ts`: `REPORT_TARGETS = ["logo", "texts", "guests", "other"] as const`, `type ReportTarget`.
  - `LogoReportInput` bekommt `target: ReportTarget` (zod `z.enum(REPORT_TARGETS)`, Fehler-Key `logoReportTargetRequired` in de/en/ru).
  - `NewLogoReport`: `target: ReportTarget; logoUrl: string | null`. `LogoReportRecord` (aus schema) entsprechend `target: string; logoUrl: string | null`.
  - `reportTargetLabel(target: ReportTarget, locale: Locale): string` in `src/lib/logo-report-mails.ts` (Messages `mail.reportTargetLogo|Texts|Guests|Other`, de/en/ru).
  - `buildLogoReportAdminMail` input: `imageUrl: string | null`, neu `target: ReportTarget`; ohne Bild kein `<img>`, Ziel-Zeile immer.

- [ ] **Step 1: Failing tests:**
  - Validierung: ohne `target` → Fehler `logoReportTargetRequired`; `target: "foo"` → Fehler; `target: "texts"` → ok mit `value.target === "texts"`.
  - `submitLogoReport`: `target: "logo"` + Event ohne Logo → 404 `logoReportNoLogo`, `insertLogoReport` nicht aufgerufen; `target: "texts"` + Body enthält `logoUrl: "https://evil"` + Event mit Logo → `insertLogoReport` mit `{ target: "texts", logoUrl: null }`; `target: "guests"` bei Event ohne Logo → ok; `target: "logo"` + Event mit Logo → `logoUrl` = gespeicherte Event-URL.
  - Admin-Mail: bei `imageUrl: null` kein `<img`, enthält `reportTargetLabel("texts","de")`; bei Logo wie bisher mit Bild.
- [ ] **Step 2: Run** `npx vitest run src/services/logo-report-service.test.ts src/lib/logo-report-mails.test.ts src/lib/validation.test.ts` → FAIL.
- [ ] **Step 3: Implementieren** (Migration-Datei, Schema, Validierung, Repository-Typ, Service, Mails, Messages).
- [ ] **Step 4: Run** dieselben Tests → PASS; dann `npx vitest run`, `npx tsc --noEmit`.

---

### Task 2: Entscheiden für Nicht-Logo-Meldungen (Service, Mails, Moderationsseite)

**Files:**
- Modify: `src/services/logo-report-service.ts` (`decideLogoReport`, `notifyOwner`), `src/lib/logo-report-mails.ts`, `src/app/api/logo-reports/moderate/route.ts` (nur falls nötig), `src/app/[locale]/logo-meldung/page.tsx`, `src/components/LogoReportDecision.tsx`, `messages/{de,en,ru}.json`
- Test: `src/services/logo-report-service.test.ts`, `src/lib/logo-report-mails.test.ts`

**Interfaces:**
- Consumes: Task 1 (`ReportTarget`, `reportTargetLabel`, `record.target`, `record.logoUrl: string | null`).
- Produces:
  - `decideLogoReport` Body `{ token, action: "remove" | "resolve" | "reject", reason? }`. `remove` nur bei `target === "logo"`, `resolve` nur bei anderen Zielen, sonst 400 `invalidRequest` ohne Statusänderung. Ergebnis-Typ `LogoReportDecision = "removed" | "resolved" | "rejected" | "stale" | "already_decided"`.
  - `resolve`: claim `open -> removed`; bei Erfolg Owner-Mail + Melder-Ergebnis-Mail; nichts löschen, keine anderen Meldungen schließen.
  - `buildLogoReportResultMail(input: { eventTitle: string; outcome: LogoReportOutcome; target: ReportTarget }, locale)` mit `LogoReportOutcome = "removed" | "rejected" | "stale"`; bei `target !== "logo"` und `removed` neutraler Text ("die gemeldeten Inhalte wurden entfernt"), Logo-Texte unverändert.
  - `buildContentOwnerRemovedMail(input: { eventTitle: string; target: Exclude<ReportTarget, "logo">; reason: LogoReportReason; eventLink: string }, locale): Mail` - Bereich (`reportTargetLabel`), Grund, Widerspruch per Antwort an info@gastzilla.de, Hinweis auf den Rechtsweg; Versand mit `replyTo: "info@gastzilla.de"` wie die Logo-Mail.
  - Moderationsseite: zeigt "Betroffen: <Ziel>"; Bild nur bei `target === "logo"` (bisherige Ersetzt-Logik bleibt). `LogoReportDecision` Props neu `target: ReportTarget`; Knöpfe bei Logo "Bild entfernen"/"Ablehnen", sonst "Erledigt - Inhalt entfernt"/"Ablehnen"; Ergebnis-Text für `resolved` ("Erledigt - Gastgeber und Melder sind informiert.").

- [ ] **Step 1: Failing tests:**
  - `resolve` auf `target: "texts"` → Ergebnis `resolved`, `closeLogoReport(id, "removed")`, `destroyLogo`/`clearEventLogoIf`/`closeOpenLogoReportsForImage` NICHT aufgerufen, Owner-Mail mit `replyTo: "info@gastzilla.de"` und Melder-Mail versendet.
  - `resolve` auf `target: "logo"` → 400, `closeLogoReport` nicht aufgerufen. `remove` auf `target: "guests"` → 400.
  - `reject` auf `target: "other"` → `rejected`, nur Melder-Mail.
  - Zweite Entscheidung (Claim verloren) → `already_decided`, keine Mail.
  - Mails: Owner-Content-Mail in de/en/ru enthält Bereich, Grund, info@gastzilla.de und den Rechtsweg-Satz; HTML-escaped (vorhandenes EVIL-Muster); Ergebnis-Mail `removed` + `target: "texts"` erwähnt kein Bild/Logo.
- [ ] **Step 2: Run** `npx vitest run src/services/logo-report-service.test.ts src/lib/logo-report-mails.test.ts` → FAIL.
- [ ] **Step 3: Implementieren** (Service, Mails, Seite, Decision-Komponente, Messages).
- [ ] **Step 4: Run** → PASS; dann `npx vitest run`, `npx tsc --noEmit`, Lint der geänderten Dateien.

---

### Task 3: Info-Seite und Melde-Dialog

**Files:**
- Modify: `src/app/event/[slug]/info/page.tsx`, `src/components/LogoReportDialog.tsx`, `messages/{de,en,ru}.json` (`logoReport.*`)

**Interfaces:**
- Consumes: Task 1 (`REPORT_TARGETS`, Body-Feld `target`).
- Produces: `LogoReportDialog` Props `{ eventId: string; logoUrl: string | null }`.

- [ ] **Step 1: Info-Seite:** Für `!isOwner` immer anzeigen (unabhängig vom Logo); `reportableLogo` wie bisher nur bei `plan === "paid"`; kleines rundes Logo nur wenn vorhanden; `<LogoReportDialog eventId={event.id} logoUrl={reportableLogo} />`.
- [ ] **Step 2: Dialog:** Link-Text "Verstoß melden" / "Report a problem" / "Сообщить о нарушении"; Dialogtitel entsprechend; erstes Pflichtfeld "Was ist betroffen?" als Radio-Gruppe mit `logo` nur wenn `logoUrl !== null` (Label "Das Logo" o. ä.), `texts` ("Titel, Texte, Ort oder Kontakt"), `guests` ("Gästeliste oder Einträge"), `other` ("Etwas anderes"); en/ru nativ. Sendet `target` mit. Einleitungstext neutral (nicht nur Bild).
- [ ] **Step 3: Run** `npx vitest run src/i18n src/no-long-dash.test.ts`, `npx tsc --noEmit`, Lint der geänderten Dateien → grün.

---

### Task 4: Rechtstexte und Hilfe

**Files:**
- Modify: `src/components/legal/Terms{De,En,Ru}.tsx` (§ 8), `src/components/legal/Privacy{De,En,Ru}.tsx` (Absatz "Meldungen"), `src/lib/help-topics-{de,en,ru}.ts`, ggf. `src/lib/faq.ts`

- [ ] **Step 1: AGB § 8:** Der Satz zum Logo-Melden wird allgemein: Gäste können Verstöße gegen diese Regeln (Logo, Texte, Gästeliste) über "Verstoß melden" in den Event-Infos melden (Tipp auf das Logo); wir prüfen und dürfen gemeldete Inhalte entfernen. Alle drei Sprachen.
- [ ] **Step 2: Datenschutz "Meldungen":** gilt für alle Meldungen (betroffener Bereich wird mitgespeichert), Rest unverändert. Alle drei Sprachen.
- [ ] **Step 3: Hilfe:** Den Logo-Satz anpassen ("Verstoß melden" statt "Bild melden") und einen Eintrag "Wie melde ich einen Verstoß?" ergänzen (de/en/ru nativ), Skill `optimizing-seo-aeo-geo` vorher laden.
- [ ] **Step 4: Run** `npx vitest run src/components/legal src/no-long-dash.test.ts src/lib` → grün.
