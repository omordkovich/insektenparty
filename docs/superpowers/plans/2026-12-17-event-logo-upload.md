# Eigenes Logo für bezahlte Events - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gastgeber bezahlter Events ersetzen das Design-Logo durch ein eigenes Bild (max. 256×256 WebP auf Cloudinary), das endgültig gelöscht wird, wann immer Logo, Event oder Konto verschwinden; Gäste können es melden, der Admin entfernt es per signiertem Link.

**Architecture:** Zwei Spalten an `events` (`logo_url`, `logo_rights_confirmed_at`) plus Tabelle `logo_reports`. Upload über `POST /api/events/[eventId]/logo` (Server prüft, dann `cloudinary`-SDK), Löschen über `DELETE`. Alle Cloudinary-Aufrufe hinter `src/lib/cloudinary-logo.ts`, damit Services ohne Netz testbar sind. Anzeige: `event-view-service` setzt `config.assets.logo` auf das eigene Logo (nur `plan === "paid"`), `getEventsByOwner` liefert es für "Meine Events". Ein täglicher Aufräumschritt im Cron `event-lifecycle` löscht verwaiste Bilder.

**Tech Stack:** Next.js 16 App Router (vor Route-Handlern mit `request.formData()` die Doku unter `node_modules/next/dist/docs/` lesen - AGENTS.md), React 19, Tailwind v4, next-intl, Drizzle + Supabase Postgres, `cloudinary` ^2.11 (schon installiert), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-event-logo-upload-design.md`

## Global Constraints

- **Keine Commits, kein Push** - der Nutzer committet selbst. Commit-Schritte entfallen.
- Nur `-` als Strich in allen Texten, Kommentaren und Messages (`src/no-long-dash.test.ts`).
- Texte in de/en/ru; en/ru nativ formulieren (Rechtstexte ausgenommen). Admin-Mail und Moderationsseite nur Deutsch (wie Feedback-Moderation).
- Rechtstexte in allen drei Sprachen gleichzeitig, `TERMS_VERSION`/`PRIVACY_VERSION` hochsetzen, `legal-parity.test.ts` grün.
- Öffentliche Texte (Preise, FAQ, Hilfe, llms.txt): Skill `optimizing-seo-aeo-geo` laden.
- Bild: quadratischer Ausschnitt, vom Gastgeber unter einer Kreismaske gewählt; exportiert in Kantenlänge `min(Ausschnitt, 256)` (**nie hochskalieren**); gespeichert als **WebP** mit `q_auto:eco`; Server-Grenze **2 MB** (2 * 1024 * 1024 Bytes); Browser nimmt Originale bis **10 MB** an. Ausschnitt mindestens **64** Original-Pixel.
- Darstellung eigenes Logo: **kreisrund**, im Event-Header immer **256 CSS-Pixel** (`w-64 h-64 rounded-full object-cover`), in "Meine Events" 40 px rund. Design-Logos unverändert.
- Nur JPG/PNG, geprüft an Magic Bytes: PNG `89 50 4E 47 0D 0A 1A 0A`, JPEG `FF D8 FF`.
- Cloudinary `public_id`: `upload/<userId>/<eventId>`; Upload mit `overwrite: true`, `invalidate: true`; gespeichert wird `secure_url` (enthält `/v<version>/`).
- Zugang über Server-Variable `CLOUDINARY_URL` (SDK liest sie selbst). Fehlt sie: Upload antwortet 503, Löschen loggt nur.
- Upload erlaubt nur, wenn `paymentMode() === "stripe"` oder `process.env.VERCEL_ENV !== "production"`. Löschen und Melden immer.
- Eigenes Logo nur in Event-Header und "Meine Events" - nie OG-Bild, Einladungskarte, QR, Mails.
- Cloudinary-Löschfehler werden geloggt, nie geworfen; die DB-Änderung gilt trotzdem.
- APIs token-fähig lassen (Mobile-App nutzt dieselben Endpunkte; `getRequestClaims`/`getRequestUserId` wie bestehende Routen).
- Kein `npm run build`, solange der Nutzer `next dev` laufen hat (vorher fragen). Selbst gestartete Dev-Server danach stoppen.

## Review Focus

1. Datei heißt `.png`, ist aber HEIC/GIF/SVG/WebP → 400 `logoInvalidType`, nichts bei Cloudinary (Task 1, Task 3).
2. Sehr breites oder hohes Bild (z. B. 4000×500) oder winziges Bild (80×60) → Ausschnitt bleibt im Bild, Kreis ist immer gefüllt, kleines Bild wird nicht hochskaliert gespeichert (Task 6, `clampCrop`/`cropOutputSize`).
3. Logo ersetzen → neue URL mit neuer Versionsnummer, Header zeigt sofort das neue Bild (Task 3).
4. Cloudinary-`destroy` schlägt fehl → `logo_url` trotzdem `null`, der tägliche Aufräumschritt löscht das Bild später (Task 4).
5. Meldung zu einem inzwischen ersetzten oder gelöschten Logo → Admin-Klick entfernt das neue Bild **nicht** (Ergebnis `stale`) (Task 7).

---

### Task 1: Datenbank + Kernmodul `event-logo`

**Files:**
- Create: `supabase/migrations/2026-12-17-event-logo.sql`
- Modify: `src/db/schema.ts` (Spalten an `events`, neue Tabelle `logoReports`)
- Create: `src/lib/event-logo.ts`
- Test: `src/lib/event-logo.test.ts`

**Interfaces:**
- Produces:
  - Schema: `events.logoUrl: text("logo_url")` (nullable), `events.logoRightsConfirmedAt: timestamp("logo_rights_confirmed_at", { withTimezone: true })` (nullable)
  - Schema: `logoReports` = `id uuid pk default random`, `eventId uuid not null references events(id) on delete cascade`, `logoUrl text not null`, `reason text not null` (check: `illegal`, `copyright`, `personal_rights`, `other`), `details text not null`, `reporterName text not null`, `reporterEmail text not null`, `locale text not null`, `status text not null default 'open'` (check: `open`, `removed`, `rejected`), `createdAt timestamptz not null default now()`, `decidedAt timestamptz null`; unique partial index auf `(event_id, lower(reporter_email)) where status = 'open'`
  - `LOGO_SIZE = 256`, `LOGO_MAX_UPLOAD_BYTES = 2 * 1024 * 1024`, `LOGO_MAX_ORIGINAL_BYTES = 10 * 1024 * 1024`
  - `type LogoImageType = "png" | "jpeg"`
  - `detectLogoImageType(bytes: Uint8Array): LogoImageType | null`
  - `logoPublicId(userId: string, eventId: string): string` → `` `upload/${userId}/${eventId}` ``
  - `logoFolderPrefix(userId: string): string` → `` `upload/${userId}/` ``
  - `parseLogoPublicId(publicId: string): { userId: string; eventId: string } | null` (nur `upload/<uuid>/<uuid>`)
  - `isLogoUploadAllowed(mode: PaymentMode, vercelEnv: string | undefined): boolean`
  - `LOGO_REPORT_REASONS = ["illegal", "copyright", "personal_rights", "other"] as const`, `type LogoReportReason`

- [ ] **Step 1: Migration schreiben.** Spalten + Tabelle + Check-Constraints + Partial-Unique-Index wie oben; Kopfkommentar im Stil von `2026-12-17-event-style.sql` inkl. "REIHENFOLGE: vor dem Deploy". RLS für `logo_reports` wie andere app-only Tabellen (prüfen, wie `purchases`-Migration es macht, und gleich halten).
- [ ] **Step 2: `schema.ts` ergänzen** (Kommentar an `logoUrl`: "nur angewendet, solange plan = 'paid'").
- [ ] **Step 3: Failing tests** in `src/lib/event-logo.test.ts`:
  - `detectLogoImageType` PNG-Signatur → `"png"`; `FF D8 FF E0 ...` → `"jpeg"`; GIF `47 49 46 38`, `<svg`, WebP `RIFF....WEBP`, HEIC `....ftypheic`, leeres Array → `null`.
  - `logoPublicId("u1","e1")` → `"upload/u1/e1"`; `parseLogoPublicId` mit zwei UUIDs → Objekt; `"upload/x/y"`, `"themes/a/b"`, `"upload/<uuid>"` → `null`.
  - `isLogoUploadAllowed("stripe","production")` → true; `("dummy","production")` → false; `("off","production")` → false; `("dummy","preview")` → true; `("dummy", undefined)` → true.
- [ ] **Step 4: Run** `npx vitest run src/lib/event-logo.test.ts` → FAIL.
- [ ] **Step 5: Implementieren** in `src/lib/event-logo.ts` (frei von Next.js, `PaymentMode` aus `@/lib/payments` nur als Typ).
- [ ] **Step 6: Run** gleiche Tests → PASS.
- [ ] **Step 7: Migration lokal/auf der Dev-DB anwenden** (Supabase-Connector `apply_migration` nur nach Rückfrage beim Nutzer; Produktion macht der Nutzer).

---

### Task 2: Cloudinary-Adapter

**Files:**
- Create: `src/lib/cloudinary-logo.ts`
- Test: `src/lib/cloudinary-logo.test.ts` (mit `vi.mock("cloudinary")`)

**Interfaces:**
- Consumes: `logoPublicId`, `logoFolderPrefix`, `LOGO_SIZE` (Task 1)
- Produces:
  - `isCloudinaryConfigured(): boolean` (`!!process.env.CLOUDINARY_URL`)
  - `uploadLogo(bytes: Uint8Array, type: LogoImageType, userId: string, eventId: string): Promise<string>` → `secure_url`
  - `destroyLogo(userId: string, eventId: string): Promise<void>` (wirft nie; loggt)
  - `destroyUserLogos(userId: string): Promise<void>` (wirft nie; `api.delete_resources_by_prefix(logoFolderPrefix(userId), { invalidate: true })`)
  - `listLogoPublicIds(): Promise<string[]>` (`api.resources({ type: "upload", prefix: "upload/", max_results: 500 })` mit `next_cursor`-Schleife)

- [ ] **Step 1: Failing tests:**
  - `uploadLogo` ruft `uploader.upload` mit Data-URI (`data:image/png;base64,...` bzw. `image/jpeg`) und Optionen `{ public_id: "upload/u/e", overwrite: true, invalidate: true, resource_type: "image", format: "webp", transformation: [{ crop: "limit", width: 256, height: 256, quality: "auto:eco" }] }` auf; gibt `secure_url` zurück.
  - `destroyLogo("u","e")` ruft `uploader.destroy("upload/u/e", { invalidate: true })`; wenn das Mock wirft → Promise resolved, `console.error` aufgerufen.
  - `destroyUserLogos("u")` ruft `api.delete_resources_by_prefix("upload/u/", { invalidate: true })`; Fehler → resolved.
  - `listLogoPublicIds` folgt `next_cursor` über zwei Seiten und liefert alle `public_id`s.
- [ ] **Step 2: Run** `npx vitest run src/lib/cloudinary-logo.test.ts` → FAIL.
- [ ] **Step 3: Implementieren** mit `import { v2 as cloudinary } from "cloudinary"`; `cloudinary.config({ secure: true })` einmalig (URL kommt aus der Umgebung).
- [ ] **Step 4: Run** → PASS.

---

### Task 3: Logo-Service + API (Upload/Löschen)

**Files:**
- Modify: `src/repositories/event-repository.ts`
- Create: `src/services/event-logo-service.ts`
- Test: `src/services/event-logo-service.test.ts`
- Create: `src/app/api/events/[eventId]/logo/route.ts`
- Modify: `messages/de.json`, `messages/en.json`, `messages/ru.json` (`errors.*`)

**Interfaces:**
- Consumes: Task 1, Task 2; `denyIfOver` aus `event-service.ts` (falls nicht exportiert: exportieren), `getEventPlanInfo`, `paymentMode`
- Produces:
  - Repository: `getEventLogoInfo(id: string, ownerId: string): Promise<{ plan: EventPlan; logoUrl: string | null } | undefined>`
  - Repository: `setEventLogo(id: string, ownerId: string, logoUrl: string | null, confirmedAt: Date | null): Promise<boolean>`
  - Service: `uploadEventLogo(eventId: string, ownerId: string, input: { file: Blob | null; rightsConfirmed: boolean }): Promise<EventServiceResult<{ logoUrl: string }>>`
  - Service: `removeEventLogo(eventId: string, ownerId: string): Promise<EventServiceResult<{ ok: true }>>`
  - Fehler-Keys (de/en/ru): `logoRightsRequired`, `logoInvalidType`, `logoTooLarge`, `logoPaidOnly`, `logoUploadUnavailable`, `logoUploadFailed`

- [ ] **Step 1: Failing tests** (Repository und `cloudinary-logo` gemockt, Muster wie `event-service.test.ts`):
  - kostenloses Event → 403 `logoPaidOnly`, `uploadLogo` nicht aufgerufen.
  - fremdes/fehlendes Event → 404.
  - Event vorbei → gleiche Antwort wie `denyIfOver`.
  - `rightsConfirmed: false` → 400 `logoRightsRequired`.
  - Datei > 2 MB → 400 `logoTooLarge`; GIF-Bytes mit `type: "image/png"` → 400 `logoInvalidType`; `uploadLogo` nie aufgerufen.
  - `isLogoUploadAllowed` false → 403 `logoUploadUnavailable`; `CLOUDINARY_URL` fehlt → 503 `logoUploadUnavailable`.
  - Erfolg: `setEventLogo(id, owner, secureUrl, <Date>)` aufgerufen, Ergebnis `{ logoUrl: secureUrl }`.
  - Zweiter Upload liefert neue URL (Mock gibt `v2`-URL) → gespeichert wird die neue.
  - `removeEventLogo`: setzt `null/null`, ruft `destroyLogo(owner, id)`; auch bei kostenlosem Event erlaubt; ohne gespeichertes Logo → ok ohne `destroyLogo`.
- [ ] **Step 2: Run** `npx vitest run src/services/event-logo-service.test.ts` → FAIL.
- [ ] **Step 3: Repository-Funktionen + Service implementieren.**
- [ ] **Step 4: Route** `src/app/api/events/[eventId]/logo/route.ts`: `POST` liest `request.formData()` (`file`, `rightsConfirmed === "true"`), `DELETE` ohne Body; Aufbau wie `src/app/api/events/[eventId]/route.ts` (`isUuid`, `getRequestClaims`, `apiErrors`, 500 → `logoUploadFailed`).
- [ ] **Step 5: Messages** in drei Sprachen ergänzen (`src/i18n/messages.test.ts` prüft Gleichheit der Schlüssel).
- [ ] **Step 6: Run** `npx vitest run src/services/event-logo-service.test.ts src/i18n` → PASS.

---

### Task 4: Endgültiges Löschen an allen Stellen + täglicher Aufräumschritt

**Files:**
- Modify: `src/services/event-service.ts` (Designwechsel, `deleteEventForOwner`)
- Modify: `src/services/lifecycle-job-service.ts`
- Modify: `src/repositories/checkout-repository.ts` (`refundPurchase`), `src/services/checkout-service.ts` (Aufrufer)
- Modify: `src/app/auth/delete-account/route.ts`
- Modify: `src/repositories/event-repository.ts` (`deleteEvent` liefert `logoUrl` mit; `getAllLogoRefs`)
- Tests: `src/services/event-service.test.ts`, `src/services/lifecycle-job-service.test.ts`, `src/services/checkout-service.test.ts`

**Interfaces:**
- Consumes: `destroyLogo`, `destroyUserLogos`, `listLogoPublicIds` (Task 2), `parseLogoPublicId` (Task 1)
- Produces:
  - `deleteEvent(...)` → `Promise<{ id: string; logoUrl: string | null } | undefined>`
  - `refundPurchase(...)` → `Promise<(PurchaseRecord & { deletedEvents: { id: string; ownerId: string }[] }) | undefined>`
  - Repository: `getAllLogoRefs(): Promise<{ id: string; ownerId: string | null; logoUrl: string | null }[]>`
  - Service: `sweepOrphanLogos(): Promise<number>` in `src/services/event-logo-service.ts` (Anzahl gelöschter Bilder)

- [ ] **Step 1: Failing tests:**
  - Designwechsel (anderes Design) bei Event mit Logo → `updateEvent` bekommt `logoUrl: null, logoRightsConfirmedAt: null`, danach `destroyLogo(owner, id)`; gleiches Design → kein Löschen.
  - `deleteEventForOwner` mit Logo → `destroyLogo`; ohne Logo → nicht aufgerufen.
  - Lifecycle-Job löscht Event mit `ownerId` → `destroyLogo(ownerId, id)` (immer aufrufen; ohne Logo ist `destroy` ein No-op bei Cloudinary).
  - Erstattung mit `deletedEvents` → `destroyLogo` je Event (in `checkout-service` nach `refundPurchase`).
  - `destroyLogo` wirft/meldet Fehler → Service-Ergebnis bleibt ok.
  - `sweepOrphanLogos`: Public-IDs `upload/A/E1` (Event existiert, `logoUrl` enthält `/upload/A/E1.`) bleibt; `upload/A/E2` (Event fehlt) → `destroyLogo("A","E2")`; `upload/A/E3` (Event existiert, `logoUrl` null) → gelöscht; nicht parsebare IDs werden übersprungen.
- [ ] **Step 2: Run** die drei Testdateien → FAIL.
- [ ] **Step 3: Implementieren.** Im Designwechsel-Zweig (`themeUpdate !== currentTheme`, `event-service.ts` ~Z. 379) Logo-Info laden und mitleeren; Cloudinary erst nach erfolgreichem `updateEvent`. `refundPurchase`: `delete(events)...returning({ id: events.id, ownerId: events.ownerId })`.
- [ ] **Step 4: Kontolöschung:** in `delete-account/route.ts` nach `deleteUser(userId)` `await destroyUserLogos(userId)` (wirft nie).
- [ ] **Step 5: Lifecycle-Job:** am Ende von `runLifecycleJob` `sweepOrphanLogos()` in `try/catch` aufrufen (nur wenn `isCloudinaryConfigured()`); Rückgabe um `logosSwept: number` erweitern und in der Cron-Route mit ausgeben.
- [ ] **Step 6: Run** → PASS; danach `npx vitest run` komplett → PASS.

---

### Task 5: Anzeige in Header und "Meine Events"

**Files:**
- Modify: `src/services/event-view-service.ts`, `src/services/event-view-service.test.ts`
- Modify: `src/repositories/event-repository.ts` (`EventListRow`, `getEventsByOwner`)
- Modify: `src/components/EventList.tsx`, `src/components/Header.tsx`, `src/app/event/[slug]/page.tsx`

**Interfaces:**
- Produces:
  - `EventViewData.logoUrl: string | null` (nur bei `plan === "paid"`, sonst `null`)
  - `EventViewData.logoReportable: boolean` (`!isOwner && logoUrl !== null`)
  - `EventViewData.logoUploadAllowed: boolean` (Owner only, `isLogoUploadAllowed(paymentMode(), process.env.VERCEL_ENV)`; sonst `false`)
  - `EventListRow.logoUrl: string | null` (bereits auf `paid` gefiltert)

- [ ] **Step 1: Failing tests** (`event-view-service.test.ts`): bezahltes Event mit `logoUrl` → `config.assets.logo === logoUrl` und `logoUrl` gesetzt; kostenloses Event mit gespeicherter `logoUrl` (nach Erstattung denkbar) → Design-Logo, `logoUrl: null`; Gast sieht `logoReportable: true`, Owner `false`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implementieren:** `assets: { ...THEME_ASSETS[theme], logo: logoUrl ?? THEME_ASSETS[theme].logo }`. `EventList.tsx`: bei `event.logoUrl` dieses Bild mit `rounded-full object-cover`, sonst wie bisher. `Header.tsx` bekommt Prop `customLogo: boolean` (aus `view.logoUrl !== null`): dann `className="h-64 w-64 rounded-full object-cover"` statt `h-auto w-64`; der Cloudinary-Loader erkennt die URL über `/image/upload/`.
- [ ] **Step 4: Run** `npx vitest run src/services/event-view-service.test.ts` → PASS.

---

### Task 6: Owner-Oberfläche (Icon, Upload-Dialog, Löschen)

**Files:**
- Create: `src/lib/logo-crop.ts` (reine Rechnung) + `src/lib/logo-crop.test.ts`
- Create: `src/components/LogoCropper.tsx` (Kreismaske, Ziehen, Zoom)
- Create: `src/components/LogoDialog.tsx`
- Modify: `src/components/EditIcons.tsx` (`ImageUploadIcon`, `TrashIcon`)
- Modify: `src/components/EventOwnerToolbar.tsx`, `src/app/event/[slug]/page.tsx`
- Modify: `messages/*.json` (`eventDialog.*` bzw. neuer Namespace `logoDialog`)

**Interfaces:**
- Consumes: `POST`/`DELETE /api/events/[eventId]/logo` (Task 3); `EventViewData.logoUrl`, `logoUploadAllowed` (Task 5)
- Produces:
  - `type Crop = { x: number; y: number; size: number }` (Quadrat in Original-Pixeln, `x`/`y` = linke obere Ecke)
  - `MIN_CROP = 64`
  - `initialCrop(srcW: number, srcH: number): Crop` (größtes zentriertes Quadrat)
  - `clampCrop(crop: Crop, srcW: number, srcH: number): Crop` (`size` zwischen `min(MIN_CROP, srcW, srcH)` und `min(srcW, srcH)`; Quadrat ganz im Bild)
  - `zoomCrop(crop: Crop, factor: number, srcW: number, srcH: number): Crop` (um die Mitte, danach `clampCrop`)
  - `cropOutputSize(crop: Crop): number` → `Math.min(Math.round(crop.size), 256)`
  - `EventOwnerToolbarProps` neu: `logoUrl: string | null`, `logoUploadAllowed: boolean`

- [ ] **Step 1: Failing tests** `logo-crop.test.ts`:
  - `initialCrop(4000, 500)` → `{ x: 1750, y: 0, size: 500 }`; `initialCrop(300, 600)` → `{ x: 0, y: 150, size: 300 }`.
  - `clampCrop({ x: -50, y: 900, size: 400 }, 1000, 1000)` → `{ x: 0, y: 600, size: 400 }`; `size: 2000` → auf 1000 begrenzt; `size: 10` bei 1000×1000 → 64.
  - `clampCrop` bei Bild 80×60: `size` höchstens 60, mindestens 60 (kleiner als `MIN_CROP` geht nicht, das Bild ist selbst kleiner).
  - `zoomCrop({ x: 0, y: 0, size: 1000 }, 2, 1000, 1000)` → `{ x: 250, y: 250, size: 500 }`; Rauszoomen über die Bildgröße → `size` = Bildkante.
  - `cropOutputSize({ size: 1000 })` → 256; `{ size: 80 }` → 80 (nicht hochskaliert).
- [ ] **Step 2: Run** `npx vitest run src/lib/logo-crop.test.ts` → FAIL; **Step 3:** implementieren; **Step 4:** PASS.
- [ ] **Step 4a: `LogoCropper`:** Props `{ bitmap: ImageBitmap; crop: Crop; onChangeAction: (crop: Crop) => void }`; zeigt das Bild in einem 256-px-Feld mit runder Maske (Bereich außerhalb des Kreises abgedunkelt); Ziehen per Pointer Events (`touch-action: none`, `setPointerCapture`), Zoom-Regler (`input type="range"`), Tastatur: Pfeiltasten verschieben um 2 % der Kante, `+`/`-` zoomen um Faktor 1.1; alle Änderungen laufen durch `clampCrop`/`zoomCrop`. `aria-label` übersetzt.
- [ ] **Step 5: Toolbar:** neuer Button ganz oben (vor `designs`): ohne Logo `ImageUploadIcon` + Label "Eigenes Logo", mit Logo `TrashIcon` + Label "Logo löschen". `OpenDialog` um `"logo"` erweitern. Der Button fehlt ganz, wenn `!logoUploadAllowed && logoUrl === null` (Spec "Live-Gang": verborgen, solange Produktion ohne echte Zahlungen läuft; ein vorhandenes Logo bleibt löschbar). Bei kostenlosen Events erscheint er, sofern `logoUploadAllowed`.
- [ ] **Step 6: `LogoDialog`** (Muster `StyleDialog` für `plan !== "paid"` → Kauf-Hinweis mit `UnlockDialog kind="event"`):
  - Bezahlt, ohne Logo: Rechte-Text, Pflicht-Checkbox, Dateiwahl `accept="image/png,image/jpeg"`; Original > 10 MB → Fehlermeldung ohne Upload; Bild per `createImageBitmap(file, { imageOrientation: "from-image" })` laden (Handyfotos richtig herum), `LogoCropper` mit `initialCrop` zeigen; "Übernehmen" zeichnet den Ausschnitt auf ein Canvas der Kante `cropOutputSize(crop)` (`drawImage(bitmap, x, y, size, size, 0, 0, out, out)`), `canvas.toBlob(..., "image/png")`, sendet als `FormData`; Ladezustand; danach `router.refresh()` und schließen. "Anderes Bild" führt zurück zur Dateiwahl.
  - Mit Logo: Vorschau + "Logo endgültig löschen?" + Bestätigen → `DELETE`, `router.refresh()`.
  - Serverfehler über die übersetzten `errors.*` anzeigen.
- [ ] **Step 7: Page** reicht `logoUrl`, `logoUploadAllowed` an `themeEdit` durch.
- [ ] **Step 8: Prüfen im Browser** (Dev-Server über `preview_start`, vorher fragen, ob der Nutzer selbst einen laufen hat): kostenloses Event → Kauf-Hinweis; bezahltes Event → Handyfoto (~5 MB, hochkant) wählen, Ausschnitt verschieben/zoomen (Maus und Touch-Emulation `resize_window` mobile) → Logo erscheint rund, 256 px, im Header und rund in "Meine Events"; kleines Bild (z. B. 100×100) → gespeichertes Asset ist 100×100, Header zeigt es trotzdem 256 px rund; Ersetzen nach Löschen; Designwechsel → Design-Logo zurück. In der Cloudinary-Konsole: Asset `upload/<userId>/<eventId>` ist WebP, ≤ 256 px, wenige KB; ein Foto mit GPS-EXIF hat nach dem Upload keine EXIF-Daten (`get-asset-details` mit `image_metadata`).

---

### Task 7: "Bild melden" + Moderation

**Files:**
- Modify: `src/lib/feedback-token.ts` (Kind `"logo_report"`) + Test
- Create: `src/repositories/logo-report-repository.ts`
- Create: `src/lib/logo-report-mails.ts` + `src/lib/logo-report-mails.test.ts`
- Create: `src/services/logo-report-service.ts` + `src/services/logo-report-service.test.ts`
- Create: `src/app/api/events/[eventId]/logo/report/route.ts`
- Create: `src/app/api/logo-reports/moderate/route.ts`
- Create: `src/app/[locale]/logo-meldung/page.tsx` (Moderationsseite, Deutsch, `noindex`, nach Muster `src/app/[locale]/feedback/moderieren/page.tsx`)
- Create: `src/components/LogoReportDialog.tsx`; Modify: `src/components/Header.tsx` (Link "Bild melden" unter dem Logo, nur wenn `logoReportable`)
- Modify: `messages/*.json`

**Interfaces:**
- Consumes: `destroyLogo` (Task 2), `setEventLogo` (Task 3), `sendEmail`, `layout/paragraph/button/escapeHtml` aus `src/lib/mail-html.ts`, `getUserContact` (Owner-Sprache + E-Mail)
- Produces:
  - `submitLogoReport(eventId: string, body: unknown): Promise<{ ok: true } | Failure<400 | 404 | 409>>`
  - `getLogoReportState(token: string | undefined): Promise<{ kind: "invalid" } | { kind: "decided" } | { kind: "open"; report: LogoReportRecord }>`
  - `decideLogoReport(body: unknown): Promise<{ ok: true; result: "removed" | "rejected" | "stale" | "already_decided" } | Failure<400 | 403>>` - Body `{ token, action: "remove" | "reject", reason?: LogoReportReason }`

- [ ] **Step 1: Failing tests** `logo-report-service.test.ts`:
  - Gültige Meldung (Grund, Begründung ≥ 10 Zeichen, Name, gültige E-Mail, `goodFaith: true`) zu Event mit Logo → Zeile mit aktueller `logoUrl`; Mails: Eingangsbestätigung an Melder (Event-Sprache), Admin-Mail an `FEEDBACK_ADMIN_EMAIL || "info@gastzilla.de"` mit Link `/de/logo-meldung?token=...`.
  - Ohne `goodFaith`, ohne Name/E-Mail, unbekannter Grund → 400. Event ohne Logo → 404. Zweite offene Meldung derselben E-Mail zum selben Event → 409 (Unique-Index).
  - `decideLogoReport` `remove` bei unveränderter `logoUrl` → `setEventLogo(null)`, `destroyLogo`, Status `removed`, Mail an Owner (Kontosprache, mit Grund und Widerspruchsweg `info@gastzilla.de`), Ergebnis-Mail an Melder.
  - `remove`, aber Event hat inzwischen andere/keine `logoUrl` → Ergebnis `stale`, nichts gelöscht, Status `rejected`, Melder bekommt "Das Bild wurde inzwischen vom Gastgeber geändert oder entfernt".
  - `reject` → Status `rejected`, nur Melder-Mail. Bereits entschieden → `already_decided`. Falscher Token-Typ → 403.
- [ ] **Step 2: Failing tests** `logo-report-mails.test.ts`: jede Mail enthält die übergebenen Werte HTML-escaped; Owner-Mail in de/en/ru vorhanden; kein langer Strich.
- [ ] **Step 3: Run** → FAIL.
- [ ] **Step 4: Implementieren** (Token-Payload `id` = Report-ID, 30 Tage gültig über `exp`; Secret `FEEDBACK_SECRET`; fehlt es → Meldung wird gespeichert, Admin-Mail ohne Link mit Hinweis, Fehler geloggt).
- [ ] **Step 5: Routen + Seite + Dialog** (Dialog-Felder wie Spec; Gast sieht danach "Danke, wir prüfen das."). Report-Route ohne Login.
- [ ] **Step 6: Run** `npx vitest run src/services/logo-report-service.test.ts src/lib/logo-report-mails.test.ts src/lib/feedback-token.test.ts` → PASS.

---

### Task 8: Rechtstexte, Feature-Listen, Hilfe

**Files:**
- Modify: `src/components/legal/TermsDe.tsx`, `TermsEn.tsx`, `TermsRu.tsx` (§ 8)
- Modify: `src/components/legal/PrivacyDe.tsx`, `PrivacyEn.tsx`, `PrivacyRu.tsx` (Abschnitt 13 + Meldungen)
- Modify: `src/lib/legal-info.ts` (`TERMS_VERSION`, `PRIVACY_VERSION` auf das Umsetzungsdatum)
- Modify: `src/lib/products.ts`, `src/lib/faq.ts`, `src/lib/help-topics-{de,en,ru}.ts`, `src/app/llms.txt/route.ts` (Skill `optimizing-seo-aeo-geo` zuerst laden)

- [ ] **Step 1: AGB § 8:** Rechte an hochgeladenen Bildern (Urheberrecht, Recht am eigenen Bild, Marken), Verbot rechtswidriger Inhalte, Entfernung nach Meldung ohne Erstattung, Freistellung im gesetzlich zulässigen Rahmen.
- [ ] **Step 2: Datenschutz:** hochgeladene Logos (Zweck, Cloudinary als Auftragsverarbeiter, Metadaten werden entfernt, gespeichert bis Löschen/Designwechsel/Event-Ende/Kontolöschung); Meldungen (Name, E-Mail, Inhalt; gelöscht mit dem Event).
- [ ] **Step 3: Versionen hochsetzen;** bestehende Tests, die die Versionen pinnen, anpassen.
- [ ] **Step 4: Feature-Listen** des bezahlten Events um "eigenes Logo" ergänzen (de/en/ru nativ).
- [ ] **Step 5: Run** `npx vitest run src/components/legal src/no-long-dash.test.ts src/lib` → PASS.

---

### Task 9: Gesamtprüfung

- [ ] **Step 1:** `npx vitest run` → alle grün.
- [ ] **Step 2:** `npx tsc --noEmit` und `npm run lint` → keine Fehler.
- [ ] **Step 3:** Ende-zu-Ende im Browser (wie Task 6 Step 8) plus: als Gast (anderes Profil/abgemeldet) "Bild melden" absenden → Admin-Mail kommt an → Link öffnen → "Bild entfernen" → Header zeigt Design-Logo, Asset in Cloudinary weg, Owner- und Melder-Mail kommen an.
- [ ] **Step 4:** Event löschen und Konto löschen (Testkonto) → Assets unter `upload/<userId>/` weg.
- [ ] **Step 5:** Dem Nutzer melden, was er selbst tun muss: `CLOUDINARY_URL` in `.env.local` und Vercel setzen, Migration auf Produktion anwenden, AGB-Abschnitt anwaltlich querlesen lassen.
