import type { Locale } from "@/i18n/config";
import { LEGAL_INFO } from "@/lib/legal-info";
import type { PaymentMode } from "@/lib/payments";
// Product catalog with prices in cents. Shown in the UI and later mapped to
// Stripe lookup keys; until then purchases are dummy purchases.

export const PRODUCTS = {
  paid_event: { label: "Event freischalten", priceCents: 299 },
  theme: { label: "Design freischalten", priceCents: 99 },
  no_badge: { label: "Ohne „made with Gastzilla“-Logo", priceCents: 99 },
} as const;

export type ProductKey = keyof typeof PRODUCTS;

// What a paid event adds - message keys of the "eventDialog" namespace.
// Shown in the unlock dialog and on the design pages.
export const PAID_EVENT_FEATURE_KEYS = [
  "allDesigns",
  "terminAbstimmenLassen",
  "terminOffenLassen",
  "datumBis12Monate",
  "schriftenUndFarben",
  "eigenesLogo",
] as const;

const PRICE_FORMAT: Record<Locale, (euros: number, cents: string) => string> = {
  de: (euros, cents) => `${euros},${cents} €`,
  en: (euros, cents) => `€${euros}.${cents}`,
  ru: (euros, cents) => `${euros},${cents} €`,
};

// 299 -> "2,99 €"
export function formatPrice(cents: number, locale: Locale): string {
  const euros = Math.floor(cents / 100);
  const rest = String(cents % 100).padStart(2, "0");
  return PRICE_FORMAT[locale](euros, rest);
}

// The VAT note shown next to every price before an order (PAngV): message
// key of the "eventDialog" namespace.
export function vatNoteKey(smallBusiness = LEGAL_INFO.smallBusiness): "vatIncluded" | "vatSmallBusiness" {
  return smallBusiness ? "vatSmallBusiness" : "vatIncluded";
}

// What a page hands down to every "Freischalten" dialog: unused event
// credits (spent before anything is bought) and how paying works: Stripe,
// dummy purchases or not at all (paymentMode(), read on the server).
export type UnlockContext = { eventCredits: number; paymentMode: PaymentMode };

// Payment methods switched on in the Stripe dashboard (live) - the one list
// the purchase dialogs (§ 312j Abs. 1 BGB: shown at the start of the order),
// the help page and llms.txt read. Change it together with the dashboard
// (Einstellungen → Zahlungsmethoden); as of 2026-12-11 these six are on.
export const PAYMENT_METHODS = ["card", "paypal", "apple_pay", "google_pay", "amazon_pay", "link"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const CARD_BRANDS = "Visa, Mastercard, American Express";
const PAYMENT_METHOD_LABELS: Record<Locale, Record<PaymentMethod, string>> = {
  de: {
    card: `Karte (${CARD_BRANDS})`,
    paypal: "PayPal",
    apple_pay: "Apple Pay",
    google_pay: "Google Pay",
    amazon_pay: "Amazon Pay",
    link: "Link von Stripe",
  },
  en: {
    card: `card (${CARD_BRANDS})`,
    paypal: "PayPal",
    apple_pay: "Apple Pay",
    google_pay: "Google Pay",
    amazon_pay: "Amazon Pay",
    link: "Link by Stripe",
  },
  ru: {
    card: `картой (${CARD_BRANDS})`,
    paypal: "через PayPal",
    apple_pay: "Apple Pay",
    google_pay: "Google Pay",
    amazon_pay: "Amazon Pay",
    link: "Link от Stripe",
  },
};
const LAST_JOIN: Record<Locale, string> = { de: " oder ", en: " or ", ru: " или " };

// "Karte (Visa, Mastercard, American Express), Apple Pay oder Google Pay"
export function paymentMethodsText(locale: Locale): string {
  const labels = PAYMENT_METHODS.map((method) => PAYMENT_METHOD_LABELS[locale][method]);
  if (labels.length === 1) return labels[0];
  return `${labels.slice(0, -1).join(", ")}${LAST_JOIN[locale]}${labels[labels.length - 1]}`;
}
