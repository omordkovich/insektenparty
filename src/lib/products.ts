import type { Locale } from "@/i18n/config";
import { LEGAL_INFO } from "@/lib/legal-info";
import type { PaymentMode } from "@/lib/payments";
// Product catalog with prices in cents. Shown in the UI and later mapped to
// Stripe lookup keys; until then purchases are dummy purchases.

export const PRODUCTS = {
  paid_event: { label: "Event freischalten", priceCents: 299 },
  theme: { label: "Design freischalten", priceCents: 99 },
  no_badge: { label: "Ohne GASTZILLA-Hinweis", priceCents: 99 },
} as const;

export type ProductKey = keyof typeof PRODUCTS;

// What a paid event adds - message keys of the "eventDialog" namespace.
// Shown in the unlock dialog and on the design pages.
export const PAID_EVENT_FEATURE_KEYS = ["allDesigns", "terminAbstimmenLassen", "terminOffenLassen", "datumBis12Monate"] as const;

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
