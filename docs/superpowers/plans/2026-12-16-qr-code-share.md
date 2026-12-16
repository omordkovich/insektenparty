# QR-Code zum Teilen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A small QR code with the event link in the event footer's contact card (right on desktop, above the "Made with" badge on mobile); tapping it opens a large version with a PNG download.

**Architecture:** The server (`Footer`, a server component) turns the share URL into an SVG path with the npm package `qrcode` (`src/lib/qr.ts`, server-only). A client component (`ShareQrCode`) renders that path small, opens a `Modal` with it large, and rasterises it to PNG in the browser via a pure markup helper (`src/lib/qr-svg.ts`, no `qrcode` import, so the library never reaches the client bundle).

**Tech Stack:** Next.js 16 (App Router), React 19, next-intl, Tailwind 4, vitest (node env, `src/**/*.test.ts` only), npm `qrcode` + `@types/qrcode`.

**Spec:** `docs/superpowers/specs/2026-12-16-qr-code-share-design.md`

## Global Constraints

- No git commits (project rule: the user commits). Skip every commit step.
- Every user-visible text in de, en and ru, written natively (not translated from German); `src/i18n/messages.test.ts` enforces key parity.
- Only "-" as dash in all texts and code comments (`src/no-long-dash.test.ts`).
- Modules `#1c1c1e` on `#ffffff`; error correction `M`; QR visible to everyone (owner and guests), also when `readOnly` or `badgeHidden`.
- Thumbnail about 96 px (`w-24`); never stored - generated from `buildEventShareUrl(slug)` on every render.

## Review Focus

- Very long slugs (long titles) → QR still builds (no throw) and the path is non-empty. Test in Task 1.
- Guests with no contact data filled in → card shows only QR + badge, no empty heading, layout still centred. Browser check in Task 3.
- Dark site mode / light-`--leaf-dark` themes (schwarz, gruen) → QR stays dark-on-white. Browser check in Task 3.
- PNG download in browsers where `canvas.toBlob` returns null → no crash; shows an error text instead. Handled in Task 2.
- Narrow phones (320 px) with owner's four icon buttons → QR doesn't push the card wider than the screen. Browser check in Task 3.

---

### Task 1: QR path + SVG markup helpers

**Files:**
- Create: `src/lib/qr.ts` (server: uses `qrcode`)
- Create: `src/lib/qr-svg.ts` (pure, client-safe)
- Test: `src/lib/qr.test.ts`
- Modify: `package.json` (dependency `qrcode`, devDependency `@types/qrcode`)

**Interfaces:**
- Produces:
  - `type QrCode = { size: number; path: string }` (in `qr-svg.ts`; `size` = modules + 2 × `QR_MARGIN`, `path` = one SVG path of 1×1 module squares in viewBox units)
  - `const QR_MARGIN = 2` (in `qr.ts`)
  - `buildQrCode(text: string): QrCode` (in `qr.ts`; `QRCode.create(text, { errorCorrectionLevel: "M" })`, merge horizontal runs of dark modules into `M{x} {y}h{n}v1h-{n}z`)
  - `qrSvgMarkup(qr: QrCode, opts: { pixels: number; color?: string; background?: string }): string` (in `qr-svg.ts`; standalone `<svg xmlns=... width/height=pixels viewBox="0 0 size size">` with a background `<rect>` and `<path fill=color>`; defaults `#1c1c1e` / `#ffffff`)
  - `qrFileName(slug: string): string` → `gastzilla-qr-${slug}.png` (in `qr-svg.ts`)

- [ ] **Step 1: Install** `npm install qrcode` and `npm install -D @types/qrcode`.
- [ ] **Step 2: Write the failing tests** in `src/lib/qr.test.ts`:
  - `buildQrCode("https://gastzilla.de/event/anna-gartenparty-k7q2xm")`: `(size - 2*QR_MARGIN - 21) % 4 === 0` (QR versions grow by 4), path starts with `M2 2h7` (top-left finder row at margin), same input → identical output, different URL → different path.
  - A 300-char slug URL builds without throwing and `size > 33`.
  - `qrSvgMarkup({size: 25, path: "M2 2h1v1h-1z"}, {pixels: 512})` contains `xmlns="http://www.w3.org/2000/svg"`, `width="512"`, `viewBox="0 0 25 25"`, `fill="#1c1c1e"`, `fill="#ffffff"`.
  - `qrFileName("anna-gartenparty-k7q2xm")` === `"gastzilla-qr-anna-gartenparty-k7q2xm.png"`.
- [ ] **Step 3: Run** `npx vitest run src/lib/qr.test.ts` → FAIL (modules missing).
- [ ] **Step 4: Implement** both files per Interfaces. `qr.ts` starts with `import "server-only"` only if that package exists in node_modules; otherwise a comment saying it is server-only.
- [ ] **Step 5: Run** `npx vitest run src/lib/qr.test.ts` → PASS.

### Task 2: `ShareQrCode` component + texts

**Files:**
- Create: `src/components/ShareQrCode.tsx` (`"use client"`)
- Modify: `messages/de.json`, `messages/en.json`, `messages/ru.json` (namespace `event`, next to `copyLink`)

**Interfaces:**
- Consumes: `QrCode`, `qrSvgMarkup`, `qrFileName` from Task 1; `Modal` (`titleId`, `onCloseAction`), `Button` (`variant="primary"`).
- Produces: `ShareQrCode({ qr, slug, title }: { qr: QrCode; slug: string; title: string })`

Messages (`event.*`):

| key | de | en | ru |
|---|---|---|---|
| `qrOpen` | QR-Code vergrößern | Show QR code larger | Показать QR-код крупнее |
| `qrTitle` | QR-Code zur Einladung | QR code for your invite | QR-код приглашения |
| `qrHint` | Mit der Handykamera scannen - schon ist die Einladung offen. | Point a phone camera at it to open the invite. | Наведите камеру телефона - и приглашение откроется. |
| `qrDownload` | Als Bild speichern | Save as image | Сохранить как картинку |
| `qrDownloadFailed` | Das Bild konnte nicht gespeichert werden. | Couldn't save the image. | Не удалось сохранить картинку. |

Behaviour:
- Thumbnail: a `<button type="button">` with `aria-label={t("qrOpen")}`, `title={t("qrOpen")}`, white rounded tile (`rounded-2xl bg-white p-1.5 border border-leaf/20 shadow-sm hover:brightness-95`), inline `<svg viewBox="0 0 size size" className="block h-auto w-24" aria-hidden>` with `<path fill="#1c1c1e" d={qr.path}/>`; `shape-rendering="crispEdges"`.
- Dialog (`useId()` for `titleId`): heading `qrTitle` (`font-display text-2xl text-leaf-dark`), the event title in muted text, the QR on a white tile at `w-full max-w-72 mx-auto`, `qrHint`, then the download button.
- Download: draw `qrSvgMarkup(qr, { pixels: 1024 })` as `data:image/svg+xml` into an `Image`, onto a 1024×1024 canvas, `canvas.toBlob` → object URL → temporary `<a download={qrFileName(slug)}>` click → revoke. Blob null or image error → show `qrDownloadFailed` (`role="alert"`, `text-danger text-sm`).

- [ ] **Step 1: Add the five keys** to all three message files.
- [ ] **Step 2: Implement** `ShareQrCode.tsx`.
- [ ] **Step 3: Run** `npx vitest run src/i18n/messages.test.ts src/no-long-dash.test.ts` → PASS; `npx tsc --noEmit` → no errors.

### Task 3: Footer layout + browser check

**Files:**
- Modify: `src/components/Footer.tsx:79-140`

**Interfaces:**
- Consumes: `buildQrCode(url)` (Task 1), `ShareQrCode` (Task 2).

Layout of the card (keep its existing classes, add the grid):
- Card: `grid md:grid-cols-[1fr_auto] md:items-center md:gap-x-8`.
- Child 1 `md:col-start-1`: contact heading/fields + password pill (unchanged content).
- Child 2 (QR) `mt-5 flex justify-center md:col-start-2 md:row-start-1 md:row-span-2 md:mt-0`: `<ShareQrCode qr={buildQrCode(shareUrl)} slug={slug} title={config.title} />`. When contact is empty, its `mt-5` is dropped (first item).
- Child 3 `md:col-start-1`: `MadeWithBadge` (unchanged props). Compute `const shareUrl = buildEventShareUrl(slug)` once and reuse it for share, invitation text and QR.

DOM order contact → QR → badge gives the mobile order for free.

- [ ] **Step 1: Implement** the layout change.
- [ ] **Step 2: Run** `npx vitest run` and `npx tsc --noEmit` and `npx eslint src/components/Footer.tsx src/components/ShareQrCode.tsx src/lib/qr.ts src/lib/qr-svg.ts` → all clean.
- [ ] **Step 3: Browser check** (dev server via preview_start, stop it afterwards): an event page at desktop width (QR right, vertically centred), mobile preset (QR between contact and badge), dark mode + a light-`--leaf-dark` theme (QR dark on white), open dialog, download PNG (check the `download` request/no error), guest view with empty contact.
