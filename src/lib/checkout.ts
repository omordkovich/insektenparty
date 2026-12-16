import type { EventPlan } from "@/lib/event-plan";
import { NO_BADGE_FEATURE, PAID_EVENT_FEATURE } from "@/lib/features";
import { PRODUCTS, type ProductKey } from "@/lib/products";
import { isSafeRelativePath } from "@/lib/redirect";
import { THEME_LABELS, type ThemeKey } from "@/lib/theme-presets";

// Ledger feature of a design unlock: "theme:<key>" (themeFeatureKey).
const THEME_FEATURE_PREFIX = "theme:";

// Pure checkout rules: prices, return urls, what a paid purchase unlocks,
// the withdrawal window and VAT. Free of Stripe and the database.

export type PurchaseProduct = "paid_event" | "event_upgrade" | "theme" | "no_badge";
export type PurchaseStatus = "pending" | "paid" | "refunded" | "expired";
export type Fulfillment = "unlocked" | "credit" | "no_effect";

// The optional reason of a withdrawal: only reasons that can oblige a refund
// despite the waiver (the buyer may also give none).
export const WITHDRAWAL_REASONS = ["not_working", "no_parental_consent"] as const;
export type WithdrawalReason = (typeof WITHDRAWAL_REASONS)[number];

export function isWithdrawalReason(value: unknown): value is WithdrawalReason {
  return typeof value === "string" && (WITHDRAWAL_REASONS as readonly string[]).includes(value);
}

// An upgrade is sold at the paid-event price.
export function lookupKeyFor(product: PurchaseProduct): ProductKey {
  return product === "event_upgrade" ? "paid_event" : product;
}

// What a purchase costs: its product, plus "Ohne GASTZILLA-Hinweis" when
// bought with a new paid event.
export function purchaseTotalCents(product: PurchaseProduct, withNoBadge: boolean): number {
  return PRODUCTS[lookupKeyFor(product)].priceCents + (withNoBadge ? PRODUCTS.no_badge.priceCents : 0);
}

// Stripe sends the currency in lowercase.
export function priceMatches(
  product: PurchaseProduct,
  price: { unit_amount: number | null; currency: string },
): boolean {
  return (
    price.unit_amount === PRODUCTS[lookupKeyFor(product)].priceCents &&
    price.currency.toLowerCase() === "eur"
  );
}

// {CHECKOUT_SESSION_ID} stays literal: Stripe replaces it. A cancel drops the
// query so no create dialog reopens.
export function checkoutUrls(
  returnPath: string,
  siteUrl: string,
): { successUrl: string; cancelUrl: string } | null {
  if (!isSafeRelativePath(returnPath)) return null;
  const base = siteUrl.replace(/\/$/, "");
  const separator = returnPath.includes("?") ? "&" : "?";
  const pathOnly = returnPath.split("?")[0];
  return {
    successUrl: `${base}${returnPath}${separator}kauf={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${base}${pathOnly}?kauf=abgebrochen`,
  };
}

// Where Stripe sends the buyer back to: the origin of the checkout request
// when it is the site itself or - outside production - localhost /
// 127.0.0.1 (local checkouts return locally); anything else gets the site.
export function checkoutOrigin(requestOrigin: string | undefined, siteUrl: string, production: boolean): string {
  if (!requestOrigin) return siteUrl;
  let url: URL;
  try {
    url = new URL(requestOrigin);
  } catch {
    return siteUrl;
  }
  if (url.origin === new URL(siteUrl).origin) return url.origin;
  if (!production && (url.hostname === "localhost" || url.hostname === "127.0.0.1")) return url.origin;
  return siteUrl;
}

// The query parameter the buyer comes back from Stripe with (see checkoutUrls).
export const CHECKOUT_RETURN_PARAM = "kauf";

// A path with its query, minus the `kauf` parameter (other parameters stay):
// where a new checkout returns to, and the address once the return notice
// has been shown.
export function withoutCheckoutParam(pathname: string, search: string): string {
  const params = new URLSearchParams(search);
  params.delete(CHECKOUT_RETURN_PARAM);
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export type FulfillmentState = {
  buyerExists: boolean;
  eventOver: boolean;
  event: { ownerId: string | null; plan: EventPlan; badgeHidden: boolean } | null;
  themeOwned: boolean;
};

export type FulfillmentAction =
  | "add_credit"
  | "upgrade_event"
  | "credit_instead"
  | "unlock_theme"
  | "hide_badge"
  | "no_effect";

// What a paid purchase does, given the state at payment time.
export function fulfillmentFor(
  product: PurchaseProduct,
  buyerId: string | null,
  state: FulfillmentState,
): FulfillmentAction {
  if (!buyerId || !state.buyerExists) return "no_effect";
  const ownEvent = state.event !== null && state.event.ownerId === buyerId && !state.eventOver;
  switch (product) {
    case "paid_event":
      return "add_credit";
    case "event_upgrade":
      return ownEvent && state.event?.plan === "free" ? "upgrade_event" : "credit_instead";
    case "theme":
      return state.themeOwned ? "no_effect" : "unlock_theme";
    case "no_badge":
      return ownEvent && state.event?.badgeHidden === false ? "hide_badge" : "no_effect";
  }
}

export function fulfillmentResult(action: FulfillmentAction): Fulfillment {
  if (action === "credit_instead") return "credit";
  if (action === "no_effect") return "no_effect";
  return "unlocked";
}

export const WITHDRAWAL_DAYS = 14;

// Open while now < paidAt + 14 days.
export function withdrawalOpen(paidAt: Date, now: Date): boolean {
  return now.getTime() < paidAt.getTime() + WITHDRAWAL_DAYS * 24 * 60 * 60 * 1000;
}

// 19 % VAT share of a gross price in cents.
export function vatIncludedCents(grossCents: number): number {
  return Math.round(grossCents - grossCents / 1.19);
}

// What a full refund takes back. Every ledger row the purchase granted goes:
// a design (events of the buyer that use it fall back to a free colour design
// unless they may keep it), the event a paid event purchase created or
// upgraded (deleted with its guest list), and a hidden GASTZILLA badge (shown
// again). An unused credit simply disappears. Rows of other features stay.
export const REFUND_FALLBACK_THEME: ThemeKey = "weiss";

export type RefundRollback = {
  entitlementIds: string[];
  deleteEventIds: string[];
  showBadgeEventIds: string[];
  removedThemes: ThemeKey[];
};

export function refundRollback(
  rows: { id: string; feature: string; consumedEventId: string | null }[],
): RefundRollback {
  const rollback: RefundRollback = { entitlementIds: [], deleteEventIds: [], showBadgeEventIds: [], removedThemes: [] };
  for (const row of rows) {
    if (row.feature.startsWith(THEME_FEATURE_PREFIX)) {
      rollback.entitlementIds.push(row.id);
      const theme = row.feature.slice(THEME_FEATURE_PREFIX.length);
      if (Object.hasOwn(THEME_LABELS, theme)) rollback.removedThemes.push(theme as ThemeKey);
    } else if (row.feature === PAID_EVENT_FEATURE) {
      rollback.entitlementIds.push(row.id);
      if (row.consumedEventId) rollback.deleteEventIds.push(row.consumedEventId);
    } else if (row.feature === NO_BADGE_FEATURE) {
      rollback.entitlementIds.push(row.id);
      if (row.consumedEventId) rollback.showBadgeEventIds.push(row.consumedEventId);
    }
  }
  return rollback;
}
