# Stripe Checkout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the dummy purchases with real payments via hosted Stripe Checkout, including order confirmation, "Meine Käufe" and the withdrawal button.

**Architecture:** A pure module decides URLs, prices and what a paid purchase unlocks; a `purchases` table records every checkout; `checkout-service` starts sessions, fulfils them idempotently (webhook and return page call the same function) and handles refunds and withdrawals. The existing ledger (`user_entitlements`) and the unlock dialog stay; only the "buy" moment changes.

**Tech Stack:** Next.js 16 (App Router), Drizzle + Supabase Postgres, `stripe` (Node SDK), nodemailer, next-intl (de/en/ru), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-08-stripe-checkout-design.md`

## Global Constraints

- **No commits** - the user commits himself. Skip every commit step of the workflow.
- Every user-facing text in de, en and ru (`messages/*.json`); only `-` as a dash (`src/no-long-dash.test.ts`).
- Legal text changes in all three languages at once, version bumped, `legal-parity.test.ts` green.
- Displayed prices come only from `src/lib/products.ts` (`paid_event` 299, `theme` 99, `no_badge` 99, EUR); Stripe prices are looked up by `lookup_key` = product key and must match.
- Checkout session: `mode: "payment"`, `expires_at` = now + 30 min, `payment_intent_data.statement_descriptor_suffix: "GASTZILLA"`, **no** `automatic_tax`, no `payment_method_types` (the dashboard decides).
- Layered architecture: routes (`src/app/api`) → services (`src/services`) → repositories (`src/repositories`); pure rules in `src/lib`.
- API routes authenticate with `getRequestClaims()` (cookie or bearer token - the mobile app uses the same endpoints).
- Local dev runs against the **production database** with the Stripe **test** key: only the owner's test accounts may buy; ask before writing test data.
- Ask the user before `npm install` and before applying a migration.

## Review Focus

1. **Reloading the return URL, or opening it as another user** - unlocks exactly once and shows the "Danke" notice only to the buyer (Task 6 tests).
2. **Owner still has an unused event credit** - `event_upgrade` checkout is refused with 409 so nobody pays for what they already have; buying an extra `paid_event` stays allowed (Task 5 tests).
3. **Stripe unreachable or price changed in the dashboard** - 503, no `purchases` row left behind (Task 5 tests).
4. **Webhook for a session without our `purchase_id`, or retried after the confirmation mail failed** - ignored with 200 / mail sent once by the cron (Task 6 and 8 tests).
5. **Event deleted or account deleted between paying and fulfilment; withdraw after a refund** - `no_effect` + owner mail; withdraw answers 409 (Task 3, 6, 7 tests).

---

### Task 1: Stripe client and payment mode

**Files:**
- Create: `src/lib/stripe.ts`
- Modify: `src/lib/payments.ts`, `.env.example`, `package.json` (via npm)
- Test: `src/lib/payments.test.ts`

**Interfaces:**
- Produces: `type PaymentMode = "stripe" | "dummy" | "off"`; `paymentMode(): PaymentMode` (payments.ts); `getStripe(): Stripe | null` and `stripeLivemode(): boolean` (stripe.ts). `isDummyPaymentEnabled()` becomes `paymentMode() === "dummy"`.

- [ ] **Step 1: Ask the user, then install** `npm install stripe` (official Node SDK, ~2 MB).
- [ ] **Step 2: Write the failing test** `payments.test.ts`:
  - `STRIPE_SECRET_KEY=sk_test_x` → `paymentMode()` is `"stripe"` (even with `PAYMENTS_DUMMY=true`)
  - no key, `PAYMENTS_DUMMY=true` → `"dummy"`; neither → `"off"`
  - `stripeLivemode()` true only for `sk_live_…`
- [ ] **Step 3: Run** `npx vitest run src/lib/payments.test.ts` - FAIL.
- [ ] **Step 4: Implement.** `getStripe()` caches one `new Stripe(key)` (no explicit apiVersion: SDK default); returns null without key.
- [ ] **Step 5: Run** the test - PASS.
- [ ] **Step 6:** `.env.example`: add `STRIPE_SECRET_KEY=`, `STRIPE_WEBHOOK_SECRET=`, `ADMIN_EMAIL=` with one German comment line each (no values).

### Task 2: `purchases` table

**Files:**
- Create: `supabase/migrations/2026-12-08-add-purchases.sql`
- Modify: `src/db/schema.ts`

**Interfaces:**
- Produces: Drizzle table `purchases` and type `PurchaseRecord`; `userEntitlements.purchaseId`. Column values as text (`product`, `status`, `fulfillment`); their TypeScript unions are defined in Task 3.

- [ ] **Step 1: Write the migration** with exactly the columns of the spec table "Datenmodell" (names, null-ness, checks, FKs: `user_id` → `auth.users` on delete set null, `event_id` → `events` on delete set null), `livemode boolean not null`, unique on `stripe_session_id` and `stripe_payment_intent_id`, index on `user_id`, `alter table … enable row level security` (no policies), then `alter table public.user_entitlements add column purchase_id uuid references public.purchases(id) on delete set null`. Header comment in German like the other migrations: additive, may run before the deploy.
- [ ] **Step 2: Mirror it in `schema.ts`** (`purchases` pgTable, `purchaseId` on `userEntitlements`).
- [ ] **Step 3: Run** `npx tsc --noEmit` - no errors.
- [ ] **Step 4: Ask the user, then apply** the migration to Supabase project `znwlcmfrxtcfvesgbudg` (additive; needed for local testing because local = production DB). Verify with `select count(*) from public.purchases` → 0.

### Task 3: Pure checkout rules

**Files:**
- Create: `src/lib/checkout.ts`
- Test: `src/lib/checkout.test.ts`

**Interfaces:**
- Produces:
  - `type PurchaseProduct = "paid_event" | "event_upgrade" | "theme" | "no_badge"`, `type PurchaseStatus = "pending" | "paid" | "refunded" | "expired"`, `type Fulfillment = "unlocked" | "credit" | "no_effect"`
  - `lookupKeyFor(product: PurchaseProduct): ProductKey` - `event_upgrade` → `"paid_event"`, others identical.
  - `priceMatches(product: PurchaseProduct, price: { unit_amount: number | null; currency: string }): boolean`
  - `checkoutUrls(returnPath: string, siteUrl: string): { successUrl: string; cancelUrl: string } | null`
  - `type FulfillmentState = { buyerExists: boolean; eventOver: boolean; event: { ownerId: string | null; plan: EventPlan; badgeHidden: boolean } | null; themeOwned: boolean }`
  - `type FulfillmentAction = "add_credit" | "upgrade_event" | "credit_instead" | "unlock_theme" | "hide_badge" | "no_effect"`
  - `fulfillmentFor(product: PurchaseProduct, buyerId: string | null, state: FulfillmentState): FulfillmentAction`
  - `fulfillmentResult(action: FulfillmentAction): Fulfillment` - `credit_instead` → `"credit"`, `no_effect` → `"no_effect"`, else `"unlocked"`.
  - `WITHDRAWAL_DAYS = 14`; `withdrawalOpen(paidAt: Date, now: Date): boolean` (open while `now < paidAt + 14 days`).
  - `vatIncludedCents(grossCents: number): number` = `Math.round(grossCents - grossCents / 1.19)`.

- [ ] **Step 1: Write the failing tests**:
  - `priceMatches("event_upgrade", { unit_amount: 299, currency: "eur" })` true; `(…, 249, "eur")` false; `(…, 299, "usd")` false; `unit_amount: null` false.
  - `checkoutUrls("/event/abc", "https://gastzilla.de")` → success `https://gastzilla.de/event/abc?kauf={CHECKOUT_SESSION_ID}`, cancel `…/event/abc?kauf=abgebrochen`.
  - `checkoutUrls("/?design=disco&event=paid", …)` → success ends `/?design=disco&event=paid&kauf={CHECKOUT_SESSION_ID}`, cancel is `https://gastzilla.de/?kauf=abgebrochen` (query dropped: no create dialog after a cancel).
  - `checkoutUrls("//evil.com", …)` and `checkoutUrls("https://evil.com", …)` → null.
  - One `fulfillmentFor` case per row of the spec table "Regeln beim Freischalten" (incl. `buyerExists: false` → `no_effect` for every product; `event_upgrade` on a `paid`, over or missing event → `credit_instead`; event of another owner → `credit_instead` / `no_effect`).
  - `withdrawalOpen` at 13 d 23 h → true, at exactly 14 d → false.
  - `vatIncludedCents(299)` 48, `vatIncludedCents(99)` 16.
- [ ] **Step 2: Run** `npx vitest run src/lib/checkout.test.ts` - FAIL.
- [ ] **Step 3: Implement** using `isSafeRelativePath` from `src/lib/redirect.ts` and `PRODUCTS` from `src/lib/products.ts`; the `{CHECKOUT_SESSION_ID}` placeholder must stay unencoded.
- [ ] **Step 4: Run** the test - PASS.

### Task 4: Purchase repository

**Files:**
- Create: `src/repositories/checkout-repository.ts`
- Modify: `src/repositories/purchase-repository.ts` (export `STRIPE_SOURCE = "stripe"`)

**Interfaces:**
- Consumes: `lockUserLedger`, `DbTransaction` (entitlement-repository), `fulfillmentFor`, `fulfillmentResult` (Task 3), `PAID_EVENT_FEATURE`, `NO_BADGE_FEATURE`, `themeFeatureKey` (features.ts).
- Produces:
  - `insertPendingPurchase(input: { userId: string; product: PurchaseProduct; eventId: string | null; theme: ThemeKey | null; returnPath: string; locale: Locale; livemode: boolean; consentAt: Date }): Promise<string>` (both consent columns = `consentAt`)
  - `setPurchaseSession(id: string, sessionId: string): Promise<void>`
  - `deletePurchase(id: string): Promise<void>` (only used when the session could not be created)
  - `getPurchase(id: string)`, `getPurchaseBySession(sessionId: string): Promise<PurchaseRecord | undefined>`
  - `fulfillPurchase(id: string, payment: { paymentIntentId: string | null; amountCents: number | null; currency: string | null }, eventOver: boolean): Promise<{ fulfilled: boolean; purchase: PurchaseRecord }>` - one transaction: `lockUserLedger` (if `user_id`), conditional update `pending → paid` (+ `paid_at`, payment fields) with `returning`; if no row: `fulfilled: false`. Else read event (owner, plan, badge) and theme ownership, call `fulfillmentFor`, apply the action with ledger rows `source = STRIPE_SOURCE, purchase_id = id` (`upgrade_event`: insert consumed `paid_event` row + `events.plan = 'paid'`; `credit_instead`/`add_credit`: unconsumed `paid_event` row; `unlock_theme`: `theme:<key>` row; `hide_badge`: `badge_hidden = true` + consumed `no_badge` row), store `fulfillment`.
  - `markPurchaseExpired(sessionId: string): Promise<void>` (only from `pending`)
  - `refundPurchase(paymentIntentId: string): Promise<PurchaseRecord | undefined>` - `paid → refunded` + `refunded_at`; deletes this purchase's ledger rows that are `theme:%` or unconsumed `paid_event`.
  - `markConfirmationSent(id: string): Promise<void>`
  - `getPaidWithoutConfirmation(paidBefore: Date): Promise<PurchaseRecord[]>`
  - `requestWithdrawal(id: string, userId: string): Promise<PurchaseRecord | undefined>` - sets `withdrawal_requested_at` only if owned, `paid` and not yet set; returns the updated row.
  - `listPurchases(userId: string, livemode: boolean): Promise<(PurchaseRecord & { eventTitle: string | null })[]>` - status `paid` or `refunded`, newest first, event title via left join.

- [ ] **Step 1: Implement** the functions above (repositories are not unit-tested in this project; the services in Tasks 5-8 mock them).
- [ ] **Step 2: Run** `npx tsc --noEmit` - no errors.

### Task 5: Start a checkout (`POST /api/checkout`)

**Files:**
- Create: `src/services/checkout-service.ts`, `src/app/api/checkout/route.ts`
- Modify: `src/services/purchase-service.ts` (export the target checks it already has: `ownedEvent`, theme validation) and `messages/{de,en,ru}.json` (`errors`)
- Test: `src/services/checkout-service.test.ts`

**Interfaces:**
- Consumes: Task 1, 3, 4; `getUserEntitlements`, `denyIfOver`.
- Produces: `startCheckout(user: { id: string; email: string | null }, body: unknown, locale: Locale): Promise<{ ok: true; data: { url: string } } | { ok: false; status: 400 | 403 | 404 | 409 | 503; error: ErrorMessage }>`. Body: `{ product, eventId?, theme?, returnPath, consentWaiver: true, consentMinor: true }`.

- [ ] **Step 1: Write the failing tests** (mock `getStripe`, repositories, entitlement-service):
  - missing or `false` consent → 400 `checkoutConsentRequired`
  - unsafe `returnPath` → 400 `invalidRequest`
  - `paymentMode() !== "stripe"` → 403 `purchasesUnavailable`
  - other user's event → 404; event over → 409 `eventOver`; `event_upgrade` on a paid event → 409 `alreadyUnlocked`; theme already owned or free → 409 `alreadyUnlocked`; `no_badge` with badge already hidden → 409
  - `event_upgrade` while `eventCredits > 0` → 409 `useCreditFirst`; `paid_event` with credits → allowed
  - Stripe `prices.list` returns 249 → 503 `checkoutUnavailable`, `insertPendingPurchase` not called; `prices.list` throws → 503
  - happy path: `insertPendingPurchase` called, `checkout.sessions.create` called with `line_items: [{ price: <id>, quantity: 1 }]`, `metadata.purchase_id`, `client_reference_id`, `customer_email`, `locale`, `payment_intent_data.statement_descriptor_suffix: "GASTZILLA"`, URLs from `checkoutUrls`, and **without** `automatic_tax`; `setPurchaseSession` called; returns the session URL
  - `sessions.create` throws → `deletePurchase` called, 503
- [ ] **Step 2: Run** `npx vitest run src/services/checkout-service.test.ts` - FAIL.
- [ ] **Step 3: Implement `startCheckout`** - price lookup via `stripe.prices.list({ lookup_keys: [key], active: true })`, cached in module memory for 10 minutes; Stripe `locale` = the user's locale.
- [ ] **Step 4: Implement the route** like `src/app/api/purchases/route.ts` (auth, `consentRequiredError`, JSON body, `apiErrors`), locale from the request (as other routes do).
- [ ] **Step 5:** add error keys `checkoutConsentRequired`, `useCreditFirst`, `checkoutUnavailable` in de/en/ru.
- [ ] **Step 6: Run** the test - PASS.

### Task 6: Fulfilment, webhook and return page

**Files:**
- Modify: `src/services/checkout-service.ts`
- Create: `src/app/api/stripe/webhook/route.ts`, `src/lib/purchase-mails.ts`, `src/lib/mail-html.ts`, `src/lib/legal-attachments.ts`
- Modify: `src/lib/feedback-mails.ts` (import `layout`, `paragraph`, `button`, `GREEN`, `escapeHtml` from `mail-html.ts`), `src/lib/email.ts` (`attachments?: { filename: string; content: string; contentType: string }[]`, passed to nodemailer)
- Test: `src/services/checkout-service.test.ts`, `src/app/api/stripe/webhook/route.test.ts`, `src/lib/purchase-mails.test.ts`

**Interfaces:**
- Produces:
  - `fulfillCheckout(sessionId: string): Promise<void>`
  - `handleStripeEvent(event: Stripe.Event): Promise<void>`
  - `type CheckoutReturn = { status: "paid"; product: PurchaseProduct } | { status: "pending" } | { status: "cancelled" }`
  - `completeCheckoutReturn(kauf: string | undefined, userId: string | null): Promise<CheckoutReturn | null>`
  - `buildOrderConfirmationMail(input: { orderNumber: string; productLabel: string; target: string | null; amountCents: number; paidAt: Date; purchasesLink: string }, locale: Locale): { subject: string; text: string; html: string }`
  - `buildWithdrawalReceiptMail(input: { orderNumber: string; productLabel: string; receivedAt: Date }, locale: Locale)` (same return shape)
  - `buildPurchaseAdminMail(input: { kind: "no_effect" | "withdrawal"; purchaseId: string; product: PurchaseProduct; amountCents: number | null; paymentIntentId: string | null })` (German only)
  - `legalAttachments(locale: Locale): { filename: string; content: string; contentType: "text/html" }[]` - AGB + Widerrufsbelehrung rendered with `renderToStaticMarkup` from `LEGAL_CONTENT`; always German (`AGB.html`, `Widerrufsbelehrung.html`), plus the translation for en/ru (`Terms-en.html` …).
  - Order number = first 8 hex chars of the purchase id, upper case.

- [ ] **Step 1: Write the failing tests**:
  - `fulfillCheckout`: session `payment_status: "unpaid"` → `fulfillPurchase` not called; paid → called with payment intent, amount, currency; `fulfilled: true` → confirmation mail sent once + `markConfirmationSent`; `fulfilled: false` (second call) → no mail; `fulfillment: "no_effect"` → also admin mail; session without `metadata.purchase_id` → nothing.
  - `handleStripeEvent`: `checkout.session.completed` / `async_payment_succeeded` → fulfil; `expired` / `async_payment_failed` → `markPurchaseExpired`; `charge.refunded` full → `refundPurchase(payment_intent)`; partial (`amount_refunded < amount`) → not called, logged; unknown type → nothing.
  - `completeCheckoutReturn`: `undefined` → null; `"abgebrochen"` → cancelled; session of another user → null and `fulfillCheckout` not called; own paid → `{ status: "paid", product }`; still pending after fulfil → pending; Stripe error during fulfil → pending (no throw).
  - Webhook route: valid signature (`stripe.webhooks.generateTestHeaderString` with a test secret) → 200 and `handleStripeEvent` called; wrong signature → 400; `handleStripeEvent` throws → 500.
  - `buildOrderConfirmationMail` (de): contains the order number, `2,99 €`, `darin 19 % USt.: 0,48 €`, `BALODEC`, the waiver confirmation sentence and the purchases link; HTML escapes the target; en/ru declare their `lang`.
  - `legalAttachments("en")` → 4 files, the German AGB contains `§ 1`, none is empty.
- [ ] **Step 2: Run** the three test files - FAIL.
- [ ] **Step 3: Implement** the mail module (extract the HTML helpers first; `feedback-mails.test.ts` must stay green), `legal-attachments.ts`, `email.ts` attachments, then the service functions. `eventOver` for `fulfillPurchase` comes from `getEventLifecycle`. Purchases link = `${SITE_URL}${localizedPath("/", locale)}?konto=kaeufe` (opens the account dialog on "Meine Käufe", Task 9). Owner mails go to `process.env.ADMIN_EMAIL || "info@gastzilla.de"`. Mail text keys in the `mail` namespace (de/en/ru); the German waiver sentence: „Du hast ausdrücklich zugestimmt, dass wir die Erweiterung sofort freischalten, und bestätigt, dass dein Widerrufsrecht damit erlischt.“
- [ ] **Step 4: Implement the webhook route**: `await request.text()`, `stripe.webhooks.constructEvent(body, request.headers.get("stripe-signature"), process.env.STRIPE_WEBHOOK_SECRET)`; 400 on a signature error, 500 if handling throws, else `{ received: true }`.
- [ ] **Step 5: Run** the tests, then `npx vitest run src/lib` - PASS.
- [ ] **Step 6:** If `renderToStaticMarkup` fails on a legal component (client-only parts), render through a server-safe variant of the failing part and note it in the summary - do not drop the attachments.

### Task 7: Withdrawal and purchase list

**Files:**
- Modify: `src/services/checkout-service.ts`, `src/app/api/purchases/route.ts` (add `GET`)
- Create: `src/app/api/purchases/[purchaseId]/withdraw/route.ts`
- Test: `src/services/checkout-service.test.ts`

**Interfaces:**
- Produces:
  - `type PurchaseItem = { id: string; product: PurchaseProduct; eventTitle: string | null; theme: ThemeKey | null; amountCents: number | null; status: "paid" | "refunded"; paidAt: string; withdrawalRequestedAt: string | null; canWithdraw: boolean }`
  - `listMyPurchases(userId: string, now: Date): Promise<PurchaseItem[]>` (livemode = `stripeLivemode()`)
  - `withdrawPurchase(userId: string, purchaseId: unknown, now: Date): Promise<{ ok: true; data: PurchaseItem } | { ok: false; status: 404 | 409; error: ErrorMessage }>`

- [ ] **Step 1: Write the failing tests**: `canWithdraw` false after 14 days, after a withdrawal and for `refunded`; withdraw: unknown/other user's id or non-uuid → 404; refunded, expired window or already withdrawn → 409 `withdrawalNotPossible`; success → receipt mail to the buyer (`getUserContact`) + admin mail, returns the item with `withdrawalRequestedAt`.
- [ ] **Step 2: Run** - FAIL.
- [ ] **Step 3: Implement** service and routes (`GET /api/purchases` → `{ purchases }`; withdraw route like the other owner routes); add `withdrawalNotPossible` to `errors` (de/en/ru).
- [ ] **Step 4: Run** - PASS.

### Task 8: Confirmation catch-up in the daily cron

**Files:**
- Modify: `src/services/lifecycle-job-service.ts`, `src/services/checkout-service.ts`
- Test: `src/services/lifecycle-job-service.test.ts`, `src/services/checkout-service.test.ts`

**Interfaces:**
- Produces: `sendMissingConfirmations(now: Date): Promise<number>` - `getPaidWithoutConfirmation(now - 1 h)`, sends each, marks it; an error on one is logged and the rest go on.

- [ ] **Step 1: Write the failing tests**: two purchases → two mails, two marks; first send throws → second still sent; `runLifecycleJob` calls it once and adds its count to `mailed`; a failure of the whole step does not stop the job.
- [ ] **Step 2: Run** - FAIL. **Step 3: Implement.** **Step 4: Run** - PASS.

### Task 9: Payment mode in the UI, unlock dialog and return notice

**Files:**
- Modify: `src/lib/products.ts` (`UnlockContext = { eventCredits: number; paymentMode: PaymentMode }`), every user of `dummyPayments` (`src/app/[locale]/page.tsx`, `EventList`, `CreateEventButton`, `BadgeRemoveButton`, `DateSettingsDialog`, `EventDialog`, `DesignPages`, `DesignPurchaseOptions`, `event-view-service.ts`), `src/components/UnlockDialog.tsx`, `src/app/[locale]/page.tsx`, `src/app/event/[slug]/page.tsx`
- Create: `src/components/CheckoutNotice.tsx`
- Modify: `messages/{de,en,ru}.json`

**Interfaces:**
- Consumes: `paymentMode()` (Task 1), `completeCheckoutReturn` (Task 6), `startHref` (start-intent.ts).
- Produces: `UnlockDialog` prop `returnPath?: string` (default `window.location.pathname`); `<CheckoutNotice result={CheckoutReturn} />`.

- [ ] **Step 1: Rename** `dummyPayments` → `paymentMode` through all listed files; dummy buttons and „Testphase …“ only for `"dummy"`.
- [ ] **Step 2: UnlockDialog in `"stripe"` mode**: two required checkboxes (text keys `checkoutWaiver`, `checkoutMinor` in `eventDialog`; German: „Ich möchte, dass die Freischaltung sofort erfolgt, und weiß, dass mein Widerrufsrecht damit erlischt.“ / „Ich bin volljährig oder meine Erziehungsberechtigten sind mit dem Kauf einverstanden.“), links to AGB and Widerruf (existing `LegalLink`), button „Weiter zur Bezahlung“ per way (disabled until both are ticked, or while busy). Click → `POST /api/checkout` with the way's body + `returnPath` + both consents → `window.location.assign(url)`; errors into the existing error field. The credit path (`usesCredit`) is unchanged.
- [ ] **Step 3: Return paths for the create dialog**: `CreateEventButton` (kind `credit`) passes `startHref({ theme: start?.theme ?? THEME_KEYS[0], paid: true }, locale)`; `EventDialog` in create mode (theme without eventId) passes `startHref({ theme, paid: way is whole event }, locale)` - the existing `?design=&event=` start intent reopens the create dialog after paying.
- [ ] **Step 4: Server-side return handling**: home page and event page read `kauf` from `searchParams` and `await completeCheckoutReturn(kauf, userId)` **before** loading entitlements / `getEventView`; pass the result to `<CheckoutNotice>` (event page: also accept `searchParams`).
- [ ] **Step 5: `CheckoutNotice`** (client): banner with the texts of the spec ("Danke! … ist freigeschaltet." with the product label / "Deine Zahlung wird bestätigt …" / "Kauf abgebrochen, es wurde nichts berechnet."), dismissible; on mount removes only the `kauf` parameter with `history.replaceState`. Keys in a new `checkout` namespace, de/en/ru.
- [ ] **Step 6: Run** `npx tsc --noEmit`, `npx eslint src`, `npm test` - all green.

### Task 10: "Meine Käufe" in the account dialog

**Files:**
- Modify: `src/components/AccountDialog.tsx` (new view `purchases`), `src/components/AccountButton.tsx` (open on `?konto=kaeufe`), `messages/{de,en,ru}.json` (`auth` namespace)
- Create: `src/components/PurchaseList.tsx`

**Interfaces:**
- Consumes: `GET /api/purchases`, `POST /api/purchases/[purchaseId]/withdraw` (Task 7), `PurchaseItem`.

- [ ] **Step 1: Implement `PurchaseList`**: loads on open; shows nothing when empty (the overview row "Meine Käufe" only appears with purchases); each row: date, product label (+ event title or design label), `formatPrice`, status („bezahlt“ / „erstattet“ / „Widerruf eingegangen am …“). `canWithdraw` → button „Vertrag widerrufen“ → second step with „Widerruf bestätigen“ and „Abbrechen“ → POST → row updates.
- [ ] **Step 2: Implement** `?konto=kaeufe` in `AccountButton`: opens the dialog on the purchases view once and removes the parameter.
- [ ] **Step 3: Run** `npx tsc --noEmit`, `npx eslint src`, `npm test` - green.

### Task 11: Legal texts

**Files:**
- Modify: `src/components/legal/Withdrawal{De,En,Ru}.tsx`, `src/components/legal/Privacy{De,En,Ru}.tsx`, `src/lib/legal-info.ts`

- [ ] **Step 1: Widerrufsbelehrung** (formal „Sie“, after the paragraph on how to declare the withdrawal), German copy: „Sie können den Widerruf auch elektronisch erklären: Melden Sie sich an und wählen Sie unter „Mein Konto“ → „Meine Käufe“ beim jeweiligen Kauf „Vertrag widerrufen“.“ - same meaning in en/ru; remove the Stripe TODO comment in all three files.
- [ ] **Step 2: Datenschutz, Stripe section**: if it does not yet say so, add (de) „Zu jedem Kauf speichern wir Produkt, Betrag, die Zeitpunkte von Bestellung und Zahlung, deine Bestätigungen vor dem Kauf (sofortige Freischaltung, Volljährigkeit) und gegebenenfalls deinen Widerruf.“ - en/ru equivalent.
- [ ] **Step 3: Bump** `WITHDRAWAL_VERSION` and `PRIVACY_VERSION` to the day of the change (not `TERMS_VERSION`).
- [ ] **Step 4: Run** `npx vitest run src/components/legal src/no-long-dash.test.ts` - PASS.

### Task 12: End-to-end check in the Stripe sandbox

- [ ] **Step 1:** Ask the user for a test account to use. Start the dev server (or use the user's on port 3000) and `stripe listen --forward-to localhost:3000/api/stripe/webhook --api-key <STRIPE_SECRET_KEY from .env.local>` in the background; put the printed `whsec_…` into `.env.local` as `STRIPE_WEBHOOK_SECRET` (user does this, it is a secret).
- [ ] **Step 2:** Buy each product once with card `4242 4242 4242 4242` (event upgrade, further event → create dialog opens, design, no badge); `4000 0025 0000 3155` (3-D Secure); `4000 0000 0000 9995` (declined → nothing unlocked); cancel on the Stripe page → "Kauf abgebrochen".
- [ ] **Step 3:** Check `purchases` rows (`livemode = false`, `fulfillment`, `confirmation_sent_at`), confirmation mails with attachments, "Meine Käufe", withdrawal (receipt + admin mail), a full refund in the dashboard (credit/design removed, upgraded event stays).
- [ ] **Step 4:** Reload a return URL → no second unlock, no second mail.
- [ ] **Step 5:** Stop every server this task started; report the results and the go-live checklist of the spec (PayPal first).

### Task 13: "Weiteres Event" creates the event at once (spec addendum 2026-12-09)

**Files:**
- Modify: `src/services/checkout-service.ts` (+ test), `src/app/api/checkout/route.ts` if the body changes, `src/components/UnlockDialog.tsx`, `src/components/CreateEventButton.tsx`, `src/components/EventDialog.tsx`, `src/components/DesignPurchaseOptions.tsx` / start-intent flow as needed, `src/components/CheckoutNotice.tsx`, `src/lib/purchase-mails.ts` (+ test), `messages/{de,en,ru}.json`
- Possibly: `src/services/event-service.ts` (export a helper to create a paid event with defaults, reusing `createEventForOwner` logic)

**Interfaces:**
- Consumes: `createEventForOwner` (event-service), `fulfillPurchase` / `PurchaseRecord.theme` / `.locale`, `completeCheckoutReturn`.
- Produces: checkout body for `paid_event` accepts `theme?: ThemeKey` (design wish; server validates it is a theme the paid event may use - every theme, since paid events include all designs); `CheckoutReturn` paid gains `eventSlug?: string` for `paid_event`.

- [ ] **Step 1: Failing tests** (checkout-service.test.ts): fulfilled `paid_event` → creates exactly one paid event with title from the purchase locale ("Mein Event" / "My event" / "Моё мероприятие"), theme from `purchase.theme`, language = purchase locale, date unknown; not fulfilled (second call) → no event; event creation throws → no throw out of fulfillCheckout, error logged, credit stays (no event); `completeCheckoutReturn` for paid_event returns the new event's slug; confirmation mail target = event title with link.
- [ ] **Step 2: Run** - FAIL. **Step 3: Implement** (create the event after a successful fulfil in `fulfillCheckout`, consuming the purchase's credit via the normal quota path; find the created event's slug for the return - e.g. store it or look it up by the consumed credit's `consumed_event_id` / purchase id).
- [ ] **Step 4: UI**: the locked "Event erstellen" button goes straight to the purchase (no create dialog before); the purchase sends `theme` = design wish (design page intent) or `weiss`/`schwarz` from `document.documentElement.dataset.siteTheme`; return path for paid_event = home (`/`), and the home page redirects to `/event/<slug>` when the return says paid with an `eventSlug` (notice shown there: „Dein neues Event ist angelegt - du kannst jetzt alles anpassen.“ de/en/ru). In the free event's create dialog: no whole-event purchase any more (hint „Erstelle zuerst dein Event - danach kannst du es freischalten.“), "Nur dieses Design" stays.
- [ ] **Step 5: Run** `npx tsc --noEmit`, `npx eslint src`, `npm test` - green.

### Task 14: Stripe invoices (spec addendum "Rechnungen über Stripe")

**Files:**
- Modify: `src/services/checkout-service.ts` (+ test), `src/components/PurchaseList.tsx`, `messages/{de,en,ru}.json`
- Create: `src/app/api/purchases/[purchaseId]/invoice/route.ts`

**Interfaces:**
- Produces: `getPurchaseInvoiceUrl(userId: string, purchaseId: unknown): Promise<{ ok: true; data: { url: string } } | { ok: false; status: 404; error: ErrorMessage }>`; route `GET /api/purchases/[purchaseId]/invoice` → `{ url }`.

- [ ] **Step 1: Failing tests**: sessions.create gets `invoice_creation: { enabled: true, invoice_data: { footer: <seller line from LEGAL_INFO>, metadata: { purchase_id } } }` and `line_items[0].tax_rates: [<id>]` when an active inclusive 19 % DE tax rate exists (taxRates.list mocked; cached); no tax_rates + console.warn when none; smallBusiness → no tax_rates and § 19 text in the footer; getPurchaseInvoiceUrl: non-uuid/foreign/unknown → 404, session without invoice → 404 `invoiceNotAvailable`, with invoice → hosted_invoice_url.
- [ ] **Step 2: Run** - FAIL. **Step 3: Implement** service + route (auth like the withdraw route). **Step 4: UI**: "Rechnung" button per row (paid/refunded) in PurchaseList → GET → `window.open(url, "_blank", "noopener")`; on 404 the row shows the error text. Texts de/en/ru (German: „Rechnung“, „Für diesen Kauf gibt es keine Rechnung.“).
- [ ] **Step 5: Run** `npx tsc --noEmit`, `npx eslint src`, `npm test` - green.

### Task 16: Withdrawal hint and optional reason (spec addendum)

**Files:**
- Create: `supabase/migrations/2026-12-09-add-withdrawal-reason.sql`
- Modify: `src/db/schema.ts`, `src/repositories/checkout-repository.ts` (`requestWithdrawal` stores the reason), `src/services/checkout-service.ts` (+ test: `withdrawPurchase(userId, purchaseId, now, reason?)`), withdraw route (optional JSON body `{ reason }`), `src/lib/purchase-mails.ts` (+ test), `src/components/PurchaseList.tsx`, `messages/{de,en,ru}.json`

**Interfaces:**
- Produces: `type WithdrawalReason = "not_working" | "no_parental_consent"` (src/lib/checkout.ts); `PurchaseItem.withdrawalReason: WithdrawalReason | null`.

- [ ] **Step 1: Migration** `alter table public.purchases add column withdrawal_reason text check (withdrawal_reason in ('not_working', 'no_parental_consent'))` (+ German header comment, additive) and schema.ts.
- [ ] **Step 2: Failing tests**: withdraw without body/reason → stored null; with valid reason → stored; invalid reason → 400 `invalidRequest` before anything is stored; admin mail shows the warning line for a reason and the "Kein Grund angegeben ..." line without; receipt mail names the reason.
- [ ] **Step 3: Run** - FAIL. **Step 4: Implement.** **Step 5: UI**: confirm step shows the hint text and a `<select>` (label „Grund (freiwillig)“) with „Keine Angabe“ + the two reasons; the choice is sent with the POST. de/en/ru.
- [ ] **Step 6: Run** `npx tsc --noEmit`, `npx eslint src`, `npm test` - green.
