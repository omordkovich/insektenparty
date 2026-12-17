import type Stripe from "stripe";
import type { PurchaseRecord } from "@/db/schema";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@/i18n/config";
import { err, type ErrorMessage } from "@/i18n/errors";
import { serverTranslator } from "@/i18n/translator";
import {
  checkoutOrigin,
  checkoutUrls,
  isWithdrawalReason,
  lookupKeyFor,
  priceMatches,
  purchaseTotalCents,
  withdrawalOpen,
  type Fulfillment,
  type PurchaseProduct,
  type WithdrawalReason,
} from "@/lib/checkout";
import { destroyLogo } from "@/lib/cloudinary-logo";
import { sendEmail } from "@/lib/email";
import { legalAttachments } from "@/lib/legal-attachments";
import { LEGAL_INFO } from "@/lib/legal-info";
import { localizedPath } from "@/lib/page-metadata";
import { paymentMode } from "@/lib/payments";
import {
  buildNoEffectDigestMail,
  buildOrderConfirmationMail,
  buildPurchaseAdminMail,
  buildWithdrawalReceiptMail,
  orderNumberOf,
  productLabel,
} from "@/lib/purchase-mails";
import { layout, paragraph } from "@/lib/mail-html";
import { buildEventShareUrl } from "@/lib/share";
import { SITE_URL } from "@/lib/site";
import { getStripe, stripeLivemode } from "@/lib/stripe";
import { PREMIUM_THEMES, THEME_LABELS, themeLabel, type ThemeKey } from "@/lib/theme-presets";
import { isUuid, validateRequestBody, validateTheme } from "@/lib/validation";
import {
  deletePurchase,
  fulfillPurchase,
  getEventCreatedByPurchase,
  getPurchase,
  getPurchaseBySession,
  hidePurchasedEventBadge,
  insertPendingPurchase,
  isPurchaseCreditConsumed,
  listPurchases,
  getPaidWithoutConfirmation,
  getPaidWithoutEffect,
  markConfirmationSent,
  markPurchaseExpired,
  refundPurchase,
  requestWithdrawal,
  setPurchaseSession,
} from "@/repositories/checkout-repository";
import { getEventForNotification } from "@/repositories/event-repository";
import { getEventBadgeHidden } from "@/repositories/purchase-repository";
import { getUserContact } from "@/repositories/user-repository";
import { getUserEntitlements } from "@/services/entitlement-service";
import { denyIfOver, getEventLifecycle } from "@/services/event-lifecycle-service";
import { createEventForOwner } from "@/services/event-service";
import { ownedEvent } from "@/services/purchase-service";

export type InvoiceResult =
  | { ok: true; data: { url: string } }
  | { ok: false; status: 404; error: ErrorMessage };

// Stripe creates the invoice a little after the payment.
const INVOICE_PENDING_MS = 5 * 60 * 1000;

export type CheckoutResult =
  | { ok: true; data: { url: string } }
  | { ok: false; status: 400 | 403 | 404 | 409 | 503; error: ErrorMessage };

type Failure = Extract<CheckoutResult, { ok: false }>;
const failure = (status: Failure["status"], key: Parameters<typeof err>[0]): Failure => ({
  ok: false,
  status,
  error: err(key),
});

const PRODUCTS: readonly PurchaseProduct[] = ["paid_event", "event_upgrade", "theme", "no_badge"];
// Stripe's minimum is 30 minutes after creation; a little more so clock skew
// and latency can't push it below.
const SESSION_MINUTES = 32;
const MAX_RETURN_PATH_LENGTH = 500;
const PRICE_TTL_MS = 10 * 60 * 1000;

// Stripe price ids by lookup key, kept for 10 minutes.
const priceCache = new Map<string, { id: string; expiresAt: number }>();

export function resetPriceCacheForTests(): void {
  priceCache.clear();
}

// The id of the Stripe tax rate "19 % inklusive" (Germany), kept for 10
// minutes. A missing one is not kept, so a rate just created in the
// dashboard is used on the next checkout.
let taxRateCache: { id: string; expiresAt: number } | null = null;

// The owner is told about a missing live tax rate once per process.
let missingTaxRateReported = false;

export function resetTaxRateCacheForTests(): void {
  taxRateCache = null;
  missingTaxRateReported = false;
}

const MISSING_TAX_RATE_NOTICE =
  "Achtung: Kein Steuersatz „USt. 19 % inklusive, DE“ im Live-Modus gefunden - Rechnungen entstehen ohne Steuerzeile. Bitte im Stripe-Dashboard anlegen.";

// Live mode without the tax rate: error in the log and one mail to the owner
// per process. Never throws - the checkout goes on without a tax line.
async function reportMissingLiveTaxRate(): Promise<void> {
  console.error(MISSING_TAX_RATE_NOTICE);
  if (missingTaxRateReported) return;
  missingTaxRateReported = true;
  try {
    await sendEmail({
      to: adminEmail(),
      subject: "Kein Steuersatz im Live-Modus gefunden",
      text: MISSING_TAX_RATE_NOTICE,
      html: layout(paragraph(MISSING_TAX_RATE_NOTICE, "font-weight:bold"), "de"),
    });
  } catch (error) {
    console.error("Mail about the missing Stripe tax rate failed:", error);
  }
}

// The tax rate of the invoice line, or null (invoice without a tax line,
// warning in the log) - a missing rate or a failing lookup never stops the
// checkout. A small business (§ 19 UStG) charges no VAT: no tax rate.
async function invoiceTaxRateId(stripe: NonNullable<ReturnType<typeof getStripe>>): Promise<string | null> {
  if (LEGAL_INFO.smallBusiness) return null;
  if (taxRateCache && taxRateCache.expiresAt > Date.now()) return taxRateCache.id;

  try {
    const { data } = await stripe.taxRates.list({ active: true, inclusive: true, limit: 100 });
    const matching = data.filter((rate) => rate.active && rate.inclusive && rate.percentage === 19);
    // Only a German rate: one of another country would put a wrong tax line
    // on the invoice.
    const rate = matching.find((candidate) => candidate.country === "DE");
    if (!rate) {
      const found = matching.map((candidate) => `${candidate.id} (country ${candidate.country ?? "none"})`);
      console.warn(
        `No active 19 % inclusive German Stripe tax rate found (19 % inclusive rates found: ${found.join(", ") || "none"}) - the invoice gets no tax line`,
      );
      if (stripeLivemode()) await reportMissingLiveTaxRate();
      return null;
    }
    taxRateCache = { id: rate.id, expiresAt: Date.now() + PRICE_TTL_MS };
    return rate.id;
  } catch (error) {
    console.warn("Stripe tax rate lookup failed - the invoice gets no tax line:", error);
    return null;
  }
}

// Footer of the Stripe invoice: the seller (in German, the contract
// language), the seller's tax number (§ 14 Abs. 4 Nr. 2 UStG - from the
// environment, so it never appears in the code or on the website; without a
// USt-IdNr it is mandatory on every invoice), plus the § 19 notice for a
// small business.
function invoiceFooter(): string {
  const taxNumber = process.env.INVOICE_TAX_NUMBER?.trim();
  const parts = [LEGAL_INFO.businessName, `Inh. ${LEGAL_INFO.name}`, LEGAL_INFO.street, LEGAL_INFO.city];
  if (taxNumber) parts.push(`St.-Nr. ${taxNumber}`);
  if (LEGAL_INFO.smallBusiness) parts.push("Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.");
  return parts.join(" · ");
}

// Description of the invoice (German, the contract language): what was
// bought, with the event title where it is known at checkout; for a design
// its name; a new event with the badge add-on names both.
function invoiceDescription(
  product: PurchaseProduct,
  theme: ThemeKey | null,
  eventTitle: string | null,
  withNoBadge = false,
): string {
  if (product === "theme") return `Design „${theme ? themeLabel(theme, "de") : productLabel(product, "de")}“`;
  const label = withNoBadge
    ? `${productLabel(product, "de")} + Event-Seite ohne „made with Gastzilla“-Logo`
    : product === "no_badge"
      ? "Event-Seite ohne „made with Gastzilla“-Logo"
      : productLabel(product, "de");
  return eventTitle ? `${label} - ${eventTitle}` : label;
}

// The id of the active Stripe price for a product, or null when it is missing
// or doesn't match the price shown in the shop.
async function verifiedPriceId(
  stripe: NonNullable<ReturnType<typeof getStripe>>,
  product: PurchaseProduct,
): Promise<string | null> {
  const key = lookupKeyFor(product);
  const cached = priceCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.id;

  const { data } = await stripe.prices.list({ lookup_keys: [key], active: true });
  const price = data[0];
  if (!price || !priceMatches(product, price)) return null;
  priceCache.set(key, { id: price.id, expiresAt: Date.now() + PRICE_TTL_MS });
  return price.id;
}

type Target = { eventId: string | null; theme: ThemeKey | null };

// A stored theme that still exists, else null.
function knownTheme(value: string | null): ThemeKey | null {
  return value !== null && Object.hasOwn(THEME_LABELS, value) ? (value as ThemeKey) : null;
}

// Is there something to buy for this target? Failure otherwise.
async function checkTarget(
  userId: string,
  product: PurchaseProduct,
  eventId: unknown,
  themeValue: unknown,
  withNoBadge = false,
): Promise<Failure | Target> {
  // Optional design wish for the event created on payment: any theme (a
  // paid event includes every design).
  if (product === "paid_event") {
    if (themeValue === undefined || themeValue === null) return { eventId: null, theme: null };
    const theme = validateTheme(themeValue);
    if (!theme.ok) return { ok: false, status: 400, error: theme.error };
    return { eventId: null, theme: theme.value };
  }

  if (product === "theme") {
    const theme = validateTheme(themeValue);
    if (!theme.ok) return { ok: false, status: 400, error: theme.error };
    if (!PREMIUM_THEMES.includes(theme.value)) return failure(409, "alreadyUnlocked");
    const { unlockedThemes } = await getUserEntitlements(userId);
    if (unlockedThemes.includes(theme.value)) return failure(409, "alreadyUnlocked");
    return { eventId: null, theme: theme.value };
  }

  const event = await ownedEvent(userId, eventId);
  if (!event) return failure(404, "eventNotFound");
  const over = await denyIfOver(event.id);
  if (over) return { ok: false, status: 409, error: over.error };

  if (product === "event_upgrade") {
    if (event.plan === "paid") return failure(409, "alreadyUnlocked");
    const { eventCredits } = await getUserEntitlements(userId);
    if (eventCredits > 0) return failure(409, "useCreditFirst");
    if (withNoBadge && (await getEventBadgeHidden(event.id))) return failure(409, "alreadyUnlocked");
  } else if (await getEventBadgeHidden(event.id)) {
    return failure(409, "alreadyUnlocked");
  }
  return { eventId: event.id, theme: null };
}

// Starts a hosted Stripe Checkout. Body: { product, eventId?, theme?,
// returnPath, consentWaiver: true, consentMinor: true, noBadge? } - theme is the
// design bought, or for paid_event the design of the event created; noBadge
// (a whole event: paid_event or event_upgrade) adds "Ohne GASTZILLA-Hinweis"
// as a second item of the same payment. Returns the url to
// send the buyer to. `origin` (of the request) is where Stripe sends the
// buyer back to, if allowed (checkoutOrigin) - otherwise the site.
export async function startCheckout(
  user: { id: string; email: string | null },
  body: unknown,
  locale: Locale,
  origin?: string,
): Promise<CheckoutResult> {
  const parsed = validateRequestBody(body);
  if (!parsed.ok) return { ok: false, status: 400, error: parsed.error };
  const { product, eventId, theme, returnPath, consentWaiver, consentMinor, noBadge } = parsed.value;
  if (typeof returnPath === "string" && returnPath.length > MAX_RETURN_PATH_LENGTH) {
    return failure(400, "invalidRequest");
  }
  if (
    noBadge !== undefined &&
    (typeof noBadge !== "boolean" || (noBadge && product !== "paid_event" && product !== "event_upgrade"))
  ) {
    return failure(400, "invalidRequest");
  }
  const withNoBadge = noBadge === true;

  if (!PRODUCTS.includes(product as PurchaseProduct)) return failure(400, "unknownProduct");
  if (consentWaiver !== true || consentMinor !== true) return failure(400, "checkoutConsentRequired");
  const returnOrigin = checkoutOrigin(origin, SITE_URL, process.env.NODE_ENV === "production");
  const urls = typeof returnPath === "string" ? checkoutUrls(returnPath, returnOrigin) : null;
  if (!urls || typeof returnPath !== "string") return failure(400, "invalidRequest");

  if (paymentMode() !== "stripe") return failure(403, "purchasesUnavailable");
  const stripe = getStripe();
  if (!stripe) return failure(403, "purchasesUnavailable");

  const kind = product as PurchaseProduct;
  const target = await checkTarget(user.id, kind, eventId, theme, withNoBadge);
  if ("ok" in target) return target;

  let priceIds: (string | null)[];
  try {
    priceIds = await Promise.all([
      verifiedPriceId(stripe, kind),
      ...(withNoBadge ? [verifiedPriceId(stripe, "no_badge")] : []),
    ]);
  } catch (error) {
    console.error("Stripe price lookup failed:", error);
    priceIds = [null];
  }
  if (priceIds.some((id) => !id)) return failure(503, "checkoutUnavailable");
  const taxRateId = await invoiceTaxRateId(stripe);
  let eventTitle: string | null = null;
  if (target.eventId) {
    try {
      eventTitle = (await getEventForNotification(target.eventId))?.title ?? null;
    } catch (error) {
      console.warn("Event title for the invoice description could not be loaded:", error);
    }
  }

  const purchaseId = await insertPendingPurchase({
    userId: user.id,
    product: kind,
    eventId: target.eventId,
    theme: target.theme,
    returnPath,
    locale,
    livemode: stripeLivemode(),
    consentAt: new Date(),
    withNoBadge,
  });

  // No usable session (Stripe error, no url, or storing it failed): the
  // pending purchase goes. The cause may be an archived tax rate: look it up
  // again next time instead of failing every checkout until the cache expires.
  async function abandon(reason: unknown): Promise<Failure> {
    console.error("Stripe checkout session failed:", reason);
    taxRateCache = null;
    await deletePurchase(purchaseId).catch((cleanupError) =>
      console.error("Pending purchase cleanup failed:", cleanupError),
    );
    return failure(503, "checkoutUnavailable");
  }

  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: priceIds.map((price) => ({
        price: price as string,
        quantity: 1,
        ...(taxRateId ? { tax_rates: [taxRateId] } : {}),
      })),
      ...(user.email ? { customer_email: user.email } : {}),
      client_reference_id: user.id,
      metadata: { purchase_id: purchaseId },
      payment_intent_data: { statement_descriptor_suffix: "GASTZILLA", metadata: { purchase_id: purchaseId } },
      // Stripe numbers an invoice after paying and mails it to the buyer.
      invoice_creation: {
        enabled: true,
        invoice_data: {
          description: invoiceDescription(kind, target.theme, eventTitle, withNoBadge),
          footer: invoiceFooter(),
          metadata: { purchase_id: purchaseId },
        },
      },
      locale,
      // Charged in euros only: the price was checked against the shop.
      adaptive_pricing: { enabled: false },
      expires_at: Math.floor(Date.now() / 1000) + SESSION_MINUTES * 60,
      success_url: urls.successUrl,
      cancel_url: urls.cancelUrl,
    });
  } catch (error) {
    return abandon(error);
  }
  if (!session.url) return abandon("Checkout session has no url");
  try {
    await setPurchaseSession(purchaseId, session.id);
  } catch (error) {
    return abandon(error);
  }
  return { ok: true, data: { url: session.url } };
}

// --- After paying ------------------------------------------------------------

const DEFAULT_ADMIN_EMAIL = "info@gastzilla.de";

function adminEmail(): string {
  return process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL;
}

// "Meine Käufe" in the account dialog (with the withdrawal button).
function purchasesLink(locale: Locale): string {
  return `${SITE_URL}${localizedPath("/", locale)}?konto=kaeufe`;
}

type CreatedEvent = { slug: string; title: string };

// What the purchase was for: the design, the event created by a
// "Weiteres Event" purchase (with its link), or the title of the event (null
// target once the event is gone). `created`: the event fulfilment has just
// created (else it is looked up).
async function purchaseTarget(
  purchase: PurchaseRecord,
  locale: Locale,
  created: CreatedEvent | null | undefined,
): Promise<{ target: string | null; targetLink: string | null }> {
  if (purchase.product === "paid_event") {
    const event = created ?? (await getEventCreatedByPurchase(purchase.id));
    return event ? { target: event.title, targetLink: buildEventShareUrl(event.slug) } : { target: null, targetLink: null };
  }
  const theme = purchase.product === "theme" ? knownTheme(purchase.theme) : null;
  if (theme) return { target: themeLabel(theme, locale), targetLink: null };
  if (!purchase.eventId) return { target: null, targetLink: null };
  return { target: (await getEventForNotification(purchase.eventId))?.title ?? null, targetLink: null };
}

// The order confirmation of a paid purchase, with AGB and
// Widerrufsbelehrung attached, in the buyer's account language. False (no
// mail) when the buyer has no account or e-mail address any more. Also used
// by the daily cron for confirmations that failed.
export async function sendOrderConfirmation(purchase: PurchaseRecord, created?: CreatedEvent | null): Promise<boolean> {
  if (!purchase.userId) return false;
  const contact = await getUserContact(purchase.userId);
  if (!contact?.email) return false;

  const { locale } = contact;
  const product = purchase.product as PurchaseProduct;
  const mail = buildOrderConfirmationMail(
    {
      orderNumber: orderNumberOf(purchase.id),
      productLabel: productLabel(product, locale, purchase.withNoBadge),
      ...(await purchaseTarget(purchase, locale, created)),
      amountCents: purchase.amountCents ?? purchaseTotalCents(product, purchase.withNoBadge),
      paidAt: purchase.paidAt ?? new Date(),
      purchasesLink: purchasesLink(locale),
    },
    locale,
  );
  await sendEmail({ to: contact.email, ...mail, attachments: legalAttachments(locale) });
  return true;
}

// The owner refunds a purchase that unlocked nothing (e.g. a design bought
// twice in parallel, or the account deleted before paying went through).
async function sendNoEffectMail(purchase: PurchaseRecord): Promise<void> {
  const mail = buildPurchaseAdminMail({
    kind: "no_effect",
    purchaseId: purchase.id,
    product: purchase.product as PurchaseProduct,
    withNoBadge: purchase.withNoBadge,
    amountCents: purchase.amountCents,
    paymentIntentId: purchase.stripePaymentIntentId,
  });
  await sendEmail({ to: adminEmail(), ...mail });
}

// The owner checks a purchase whose amount or currency differs from the
// shop price (Adaptive Pricing is off, so this should never happen).
async function sendAmountMismatchMail(
  purchase: PurchaseRecord,
  session: { amount_total: number | null; currency: string | null },
  expectedCents: number,
): Promise<void> {
  const mail = buildPurchaseAdminMail({
    kind: "amount_mismatch",
    purchaseId: purchase.id,
    product: purchase.product as PurchaseProduct,
    withNoBadge: purchase.withNoBadge,
    amountCents: session.amount_total,
    paymentIntentId: purchase.stripePaymentIntentId,
    currency: session.currency,
    expectedCents,
  });
  await sendEmail({ to: adminEmail(), ...mail });
}

// "Weiteres Event": the paid event is created right with the payment (the
// service is performed at once), spending the credit just granted - same
// rules as "Event erstellen" (quota, slug, lock). Title and language from the
// page language of the purchase, the design wish or "weiss", no date yet. A
// failure is only logged: the credit stays unused and the buyer can create
// the event by hand.
async function createPurchasedEvent(purchase: PurchaseRecord, ownerId: string): Promise<CreatedEvent | null> {
  const locale = isLocale(purchase.locale) ? purchase.locale : DEFAULT_LOCALE;
  const title = serverTranslator(locale, "checkout")("defaultEventTitle");
  try {
    const result = await createEventForOwner(
      ownerId,
      {
        theme: knownTheme(purchase.theme) ?? "weiss",
        title,
        paid: true,
        language: locale,
        date: { mode: "unknown" },
      },
      { creditPurchaseId: purchase.id },
    );
    if (result.ok) return { slug: result.data.slug, title };
    console.error(
      `Event for purchase ${purchase.id} was not created (${result.status} ${result.error.key}) - the credit stays unused`,
    );
  } catch (error) {
    console.error(`Event for purchase ${purchase.id} could not be created - the credit stays unused:`, error);
  }
  return null;
}

// "Ohne GASTZILLA-Hinweis" bought with a whole event: hidden on the event
// just created (paid_event) or on the event unlocked (event_upgrade - also
// when the upgrade became a credit, e.g. the event was already paid). A
// failure (no event, or the database) is only logged for a manual look -
// the payment is done and the event stays.
async function hideBadgeOfBoughtEvent(
  purchase: PurchaseRecord,
  ownerId: string,
  created: CreatedEvent | null,
): Promise<void> {
  const target =
    purchase.product === "event_upgrade" && purchase.eventId
      ? { eventId: purchase.eventId }
      : created
        ? { slug: created.slug }
        : null;
  if (!target) {
    console.error(`Purchase ${purchase.id}: no event to hide the badge of - needs a manual look`);
    return;
  }
  const label = "slug" in target ? target.slug : target.eventId;
  try {
    if (!(await hidePurchasedEventBadge(purchase.id, ownerId, target))) {
      console.error(`Purchase ${purchase.id}: the badge of event ${label} was not hidden - needs a manual look`);
    }
  } catch (error) {
    console.error(`Purchase ${purchase.id}: hiding the badge of event ${label} failed - needs a manual look:`, error);
  }
}

// Turns a paid Checkout Session into what it buys, exactly once (the
// webhook and the return page both call it). The session is read from
// Stripe itself. A session we don't know is ignored, so its webhook isn't
// retried forever. Stripe and database errors are thrown (the webhook
// answers 500 and Stripe retries); a failed mail only is logged - the daily
// cron sends missing confirmations. Only the call that fulfils creates the
// event of a "Weiteres Event" purchase (before the confirmation, which
// links it).
export async function fulfillCheckout(sessionId: string): Promise<void> {
  await fulfill(sessionId);
}

// fulfillCheckout; true when this very call fulfilled the purchase.
async function fulfill(sessionId: string): Promise<boolean> {
  const stripe = getStripe();
  if (!stripe) throw new Error("Stripe is not configured");

  const session = await stripe.checkout.sessions.retrieve(sessionId);
  const purchaseId = session.metadata?.purchase_id;
  const purchase = purchaseId ? await getPurchase(purchaseId) : undefined;
  if (!purchase) {
    console.warn(`Checkout session ${sessionId} belongs to no known purchase - ignored`);
    return false;
  }
  if (session.payment_status !== "paid") return false;

  const eventOver = purchase.eventId ? (await getEventLifecycle(purchase.eventId))?.stage !== "active" : false;
  const paymentIntent = session.payment_intent;
  const { fulfilled, purchase: result } = await fulfillPurchase(
    purchase.id,
    {
      paymentIntentId: typeof paymentIntent === "string" ? paymentIntent : (paymentIntent?.id ?? null),
      amountCents: session.amount_total,
      currency: session.currency,
    },
    eventOver,
  );

  if (!fulfilled) {
    if (result.status === "expired") {
      console.error(`Purchase ${result.id} was paid, but its checkout had expired - nothing unlocked, needs a manual look`);
    }
    return false;
  }

  const expectedCents = purchaseTotalCents(result.product as PurchaseProduct, result.withNoBadge);
  if (session.currency !== "eur" || session.amount_total !== expectedCents) {
    console.error(
      `Purchase ${result.id} was paid with ${session.amount_total} ${session.currency}, the shop price is ${expectedCents} eur - needs a manual look`,
    );
    try {
      await sendAmountMismatchMail(result, session, expectedCents);
    } catch (error) {
      console.error(`Owner mail for purchase ${result.id} (amount mismatch) failed:`, error);
    }
  }
  if (result.fulfillment === "no_effect") {
    try {
      await sendNoEffectMail(result);
    } catch (error) {
      console.error(`Owner mail for purchase ${result.id} (no effect, refund needed) failed:`, error);
    }
  }
  const created =
    result.product === "paid_event" && result.fulfillment === "unlocked" && result.userId
      ? await createPurchasedEvent(result, result.userId)
      : null;
  if (result.withNoBadge && result.fulfillment !== "no_effect" && result.userId) {
    await hideBadgeOfBoughtEvent(result, result.userId, created);
  }
  try {
    // Marked without a mail, too, when there is nobody left to mail.
    await sendOrderConfirmation(result, created);
    await markConfirmationSent(result.id);
  } catch (error) {
    console.error(`Order confirmation for purchase ${result.id} failed - the cron sends it later:`, error);
  }
  return true;
}

// Daily cron: sends the confirmations that failed right after payment (the
// legal order confirmation must not stay missing). Purchases paid within the
// last hour are skipped, they may just be in the process. Marked also when
// there is nobody to mail; an error on one purchase is logged, it is retried
// on the next run, and the rest go on. Returns the number of mails sent.
export async function sendMissingConfirmations(now: Date): Promise<number> {
  const purchases = await getPaidWithoutConfirmation(new Date(now.getTime() - 60 * 60 * 1000));
  let sent = 0;
  for (const purchase of purchases) {
    try {
      if (await sendOrderConfirmation(purchase)) sent += 1;
      await markConfirmationSent(purchase.id);
    } catch (error) {
      console.error(`Order confirmation for purchase ${purchase.id} failed:`, error);
    }
  }
  return sent;
}

// Daily cron: one reminder to the owner listing every live-mode paid
// purchase that had no effect and still waits for its refund (until the
// refund webhook marks it refunded); test-mode purchases never remind.
// Errors are thrown (the cron logs them). Returns the number of purchases
// listed (0 = no mail).
export async function sendNoEffectReminder(): Promise<number> {
  const purchases = await getPaidWithoutEffect(true);
  if (purchases.length === 0) return 0;
  const mail = buildNoEffectDigestMail(
    purchases.map((purchase) => ({
      purchaseId: purchase.id,
      product: purchase.product as PurchaseProduct,
      withNoBadge: purchase.withNoBadge,
      amountCents: purchase.amountCents,
      currency: purchase.currency,
      paymentIntentId: purchase.stripePaymentIntentId,
      paidAt: purchase.paidAt,
    })),
  );
  await sendEmail({ to: adminEmail(), ...mail });
  return purchases.length;
}

function paymentIntentId(charge: Stripe.Charge): string | null {
  const intent = charge.payment_intent;
  return typeof intent === "string" ? intent : (intent?.id ?? null);
}

// The Stripe webhook events we act on; all others are ignored.
export async function handleStripeEvent(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await fulfillCheckout(event.data.object.id);
      return;
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed":
      await markPurchaseExpired(event.data.object.id);
      return;
    case "charge.refunded": {
      const charge = event.data.object;
      const intent = paymentIntentId(charge);
      if (!intent || charge.amount_refunded < charge.amount) {
        console.warn(
          `Refund of charge ${charge.id} ignored (${charge.amount_refunded} of ${charge.amount} refunded, payment intent ${intent}) - only full refunds take back a purchase`,
        );
        return;
      }
      const refunded = await refundPurchase(intent);
      if (!refunded) {
        console.warn(`Refund for payment intent ${intent}: no paid purchase found - nothing taken back`);
        return;
      }
      // The events the refund deleted take their uploaded logo with them.
      for (const deleted of refunded.deletedEvents) {
        try {
          await destroyLogo(deleted.ownerId, deleted.id);
        } catch (error) {
          console.error(`Refund: destroying the logo of event ${deleted.id} failed:`, error);
        }
      }
      return;
    }
    default:
      return;
  }
}

// The webhook usually fulfils first and may still be creating the event of
// a "Weiteres Event" purchase when the buyer is back: the return waits for
// it a little (only right after paying), then shows the start page notice.
const EVENT_WAIT_WINDOW_MS = 30_000;
const EVENT_WAIT_STEP_MS = 400;
const EVENT_WAIT_MAX_MS = 3_000;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// The event the purchase created. While the payment is recent and another
// call (the webhook) fulfilled it, waits a little for it - when this return
// fulfilled the purchase itself, creating has already finished.
async function purchasedEvent(
  purchase: PurchaseRecord,
  fulfilledHere: boolean,
): Promise<{ slug: string; title: string } | undefined> {
  let event = await getEventCreatedByPurchase(purchase.id);
  const elapsed = purchase.paidAt ? Date.now() - purchase.paidAt.getTime() : Infinity;
  if (event || fulfilledHere || elapsed < 0 || elapsed > EVENT_WAIT_WINDOW_MS) return event;
  for (let waited = EVENT_WAIT_STEP_MS; !event && waited <= EVENT_WAIT_MAX_MS; waited += EVENT_WAIT_STEP_MS) {
    await sleep(EVENT_WAIT_STEP_MS);
    event = await getEventCreatedByPurchase(purchase.id);
  }
  return event;
}

export type CheckoutReturn =
  // eventSlug: the event a "Weiteres Event" purchase created (the start page
  // goes there).
  | { status: "paid"; product: PurchaseProduct; fulfillment: Fulfillment; eventSlug?: string }
  | { status: "pending" }
  | { status: "cancelled" };

// The return page after Stripe (`?kauf=<session id>` or `?kauf=abgebrochen`).
// Only the buyer sees a result; null = show nothing. Fulfils right away, so
// the purchase works even before the webhook arrives.
export async function completeCheckoutReturn(
  kauf: string | undefined,
  userId: string | null,
): Promise<CheckoutReturn | null> {
  if (kauf === "abgebrochen") return { status: "cancelled" };
  if (!kauf || !kauf.startsWith("cs_") || !userId) return null;

  const purchase = await getPurchaseBySession(kauf);
  if (!purchase || purchase.userId !== userId) return null;

  let fulfilledHere = false;
  if (purchase.status === "pending") {
    try {
      fulfilledHere = await fulfill(kauf);
    } catch (error) {
      console.error(`Fulfilment on return from checkout ${kauf} failed - waiting for the webhook:`, error);
    }
  }

  const current = (await getPurchase(purchase.id)) ?? purchase;
  if (current.status === "paid") {
    const product = current.product as PurchaseProduct;
    // Set together with "paid" (in the same transaction).
    const fulfillment = (current.fulfillment ?? "unlocked") as Fulfillment;
    const event =
      product === "paid_event" && fulfillment === "unlocked" ? await purchasedEvent(current, fulfilledHere) : undefined;
    return { status: "paid", product, fulfillment, ...(event ? { eventSlug: event.slug } : {}) };
  }
  if (current.status === "expired") return { status: "cancelled" };
  if (current.status === "refunded") return null;
  return { status: "pending" };
}

// --- Meine Käufe and withdrawal ------------------------------------------------

export type PurchaseItem = {
  id: string;
  product: PurchaseProduct;
  eventTitle: string | null;
  theme: ThemeKey | null;
  amountCents: number | null;
  status: "paid" | "refunded";
  paidAt: string;
  withdrawalRequestedAt: string | null;
  withdrawalReason: WithdrawalReason | null;
  /** paid_event / event_upgrade: "Ohne GASTZILLA-Hinweis" was bought with it. */
  withNoBadge: boolean;
  canWithdraw: boolean;
};

export type WithdrawResult =
  | { ok: true; data: PurchaseItem }
  | { ok: false; status: 400 | 404 | 409; error: ErrorMessage };

function toPurchaseItem(purchase: PurchaseRecord, eventTitle: string | null, now: Date): PurchaseItem {
  const paidAt = purchase.paidAt ?? purchase.createdAt;
  return {
    id: purchase.id,
    product: purchase.product as PurchaseProduct,
    eventTitle,
    // Only a design purchase is for a design (paid_event keeps its wish there).
    theme: purchase.product === "theme" ? knownTheme(purchase.theme) : null,
    amountCents: purchase.amountCents,
    status: purchase.status === "refunded" ? "refunded" : "paid",
    paidAt: paidAt.toISOString(),
    withdrawalRequestedAt: purchase.withdrawalRequestedAt?.toISOString() ?? null,
    withdrawalReason: toWithdrawalReason(purchase.withdrawalReason),
    withNoBadge: purchase.withNoBadge,
    canWithdraw:
      purchase.status === "paid" &&
      purchase.paidAt !== null &&
      purchase.withdrawalRequestedAt === null &&
      withdrawalOpen(purchase.paidAt, now),
  };
}

// The user's paid and refunded purchases (test or live mode as configured),
// newest first.
export async function listMyPurchases(userId: string, now: Date): Promise<PurchaseItem[]> {
  const rows = await listPurchases(userId, stripeLivemode());
  return rows.map(({ eventTitle, ...purchase }) => toPurchaseItem(purchase, eventTitle, now));
}

// The stored reason when it is a known code, else none.
function toWithdrawalReason(value: string | null): WithdrawalReason | null {
  return isWithdrawalReason(value) ? value : null;
}

// Receipt to the buyer and notice to the owner. Throws on a mail error.
async function sendWithdrawalMails(purchase: PurchaseRecord, receivedAt: Date): Promise<void> {
  const product = purchase.product as PurchaseProduct;
  const contact = purchase.userId ? await getUserContact(purchase.userId) : undefined;
  // Nothing delivered (no effect, or no event created with its credit): the
  // waiver does not apply and the owner has to refund. An event created and
  // deleted later was delivered.
  const notDelivered =
    purchase.fulfillment === "no_effect" ||
    (product === "paid_event" && !(await isPurchaseCreditConsumed(purchase.id)));
  const results = await Promise.allSettled([
    contact?.email
      ? sendEmail({
          to: contact.email,
          ...buildWithdrawalReceiptMail(
            {
              orderNumber: orderNumberOf(purchase.id),
              productLabel: productLabel(product, contact.locale, purchase.withNoBadge),
              receivedAt,
              reason: toWithdrawalReason(purchase.withdrawalReason),
            },
            contact.locale,
          ),
        })
      : Promise.resolve(),
    sendEmail({
      to: adminEmail(),
      ...buildPurchaseAdminMail({
        kind: "withdrawal",
        purchaseId: purchase.id,
        product,
        withNoBadge: purchase.withNoBadge,
        amountCents: purchase.amountCents,
        paymentIntentId: purchase.stripePaymentIntentId,
        reason: toWithdrawalReason(purchase.withdrawalReason),
        notDelivered,
      }),
    }),
  ]);
  const failed = results.find((result) => result.status === "rejected");
  if (failed) throw failed.reason;
}

// "Vertrag widerrufen": records the buyer's declaration (own paid purchase,
// within 14 days, once) and sends the receipt. The reason is optional (none =
// undefined or null); anything but the known codes is a 400 before anything
// is stored. The declaration is what counts, so a failed mail is only logged.
// The owner then refunds in Stripe.
export async function withdrawPurchase(
  userId: string,
  purchaseId: unknown,
  now: Date,
  reason?: unknown,
): Promise<WithdrawResult> {
  if (typeof purchaseId !== "string" || !isUuid(purchaseId)) return { ok: false, status: 404, error: err("invalidRequest") };
  if (reason !== undefined && reason !== null && !isWithdrawalReason(reason)) {
    return { ok: false, status: 400, error: err("invalidRequest") };
  }
  const purchase = await getPurchase(purchaseId);
  if (!purchase || purchase.userId !== userId) return { ok: false, status: 404, error: err("invalidRequest") };

  const notPossible = { ok: false, status: 409, error: err("withdrawalNotPossible") } as const;
  const open = purchase.paidAt !== null && withdrawalOpen(purchase.paidAt, now);
  if (purchase.status !== "paid" || !open || purchase.withdrawalRequestedAt !== null) return notPossible;

  const updated = await requestWithdrawal(purchase.id, userId, reason ?? null);
  if (!updated) return notPossible;

  try {
    await sendWithdrawalMails(updated, updated.withdrawalRequestedAt ?? now);
  } catch (error) {
    console.error(`Withdrawal mails for purchase ${updated.id} failed (the withdrawal is stored):`, error);
  }
  // Only for the list row: the withdrawal is stored, so an error here must
  // not turn it into a failure.
  let eventTitle: string | null = null;
  if (updated.eventId) {
    try {
      eventTitle = (await getEventForNotification(updated.eventId))?.title ?? null;
    } catch (error) {
      console.error(`Event title for withdrawn purchase ${updated.id} could not be loaded:`, error);
    }
  }
  return { ok: true, data: toPurchaseItem(updated, eventTitle, now) };
}

// "Rechnung" in Meine Käufe: the link to the Stripe page of the invoice of
// the user's own paid or refunded purchase (PDF download there), fetched
// fresh from Stripe (session -> invoice). Purchases from before invoices and
// those of the other Stripe mode have none. Stripe errors are thrown.
export async function getPurchaseInvoiceUrl(
  userId: string,
  purchaseId: unknown,
  now: Date = new Date(),
): Promise<InvoiceResult> {
  if (typeof purchaseId !== "string" || !isUuid(purchaseId)) return { ok: false, status: 404, error: err("invalidRequest") };
  const purchase = await getPurchase(purchaseId);
  if (!purchase || purchase.userId !== userId) return { ok: false, status: 404, error: err("invalidRequest") };

  const notAvailable = { ok: false, status: 404, error: err("invoiceNotAvailable") } as const;
  const stripe = getStripe();
  if (
    !stripe ||
    !purchase.stripeSessionId ||
    (purchase.status !== "paid" && purchase.status !== "refunded") ||
    purchase.livemode !== stripeLivemode()
  ) {
    return notAvailable;
  }

  const session = await stripe.checkout.sessions.retrieve(purchase.stripeSessionId, { expand: ["invoice"] });
  const invoice = typeof session.invoice === "string" ? await stripe.invoices.retrieve(session.invoice) : session.invoice;
  const url = invoice?.hosted_invoice_url;
  if (url) return { ok: true, data: { url } };
  // Paid just now: the invoice is probably still being created.
  if (!invoice && purchase.paidAt && now.getTime() - purchase.paidAt.getTime() < INVOICE_PENDING_MS) {
    return { ok: false, status: 404, error: err("invoicePending") };
  }
  return notAvailable;
}
