import { INTL_FORMAT_LOCALE, type Locale } from "@/i18n/config";
import { serverTranslator } from "@/i18n/translator";
import { vatIncludedCents, type PurchaseProduct, type WithdrawalReason } from "@/lib/checkout";
import { LEGAL_INFO } from "@/lib/legal-info";
import { button, escapeHtml, GREEN, layout, paragraph } from "@/lib/mail-html";
import { formatPrice } from "@/lib/products";

// Mails of a Stripe purchase: the order confirmation and the withdrawal
// receipt to the buyer (account language), and the owner mails (German).

type Mail = { subject: string; text: string; html: string };

const PRODUCT_KEYS = {
  paid_event: "productPaidEvent",
  event_upgrade: "productEventUpgrade",
  theme: "productTheme",
  no_badge: "productNoBadge",
} as const satisfies Record<PurchaseProduct, string>;

const REASON_KEYS = {
  not_working: "withdrawalReasonNotWorking",
  no_parental_consent: "withdrawalReasonNoParentalConsent",
} as const satisfies Record<WithdrawalReason, string>;

const TIME_ZONE = "Europe/Berlin";

// The order number the buyer sees: the first 8 hex chars of the purchase id.
export function orderNumberOf(purchaseId: string): string {
  return purchaseId.replace(/-/g, "").slice(0, 8).toUpperCase();
}

// With "Ohne GASTZILLA-Hinweis" bought along: both items, joined by "+".
export function productLabel(product: PurchaseProduct, locale: Locale, withNoBadge = false): string {
  const t = serverTranslator(locale, "mail");
  return withNoBadge ? `${t(PRODUCT_KEYS[product])} + ${t(PRODUCT_KEYS.no_badge)}` : t(PRODUCT_KEYS[product]);
}

function formatDate(date: Date, locale: Locale, withTime = false): string {
  return date.toLocaleString(INTL_FORMAT_LOCALE[locale], {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

// Small grey lines (order details, seller) without the paragraph spacing.
function lines(values: string[], style = ""): string {
  return `<p style="margin:0 0 16px;line-height:1.5;${style}">${values.map(escapeHtml).join("<br>")}</p>`;
}

// Order confirmation (durable medium, § 312f BGB): what was bought, price
// with VAT, seller, the confirmed waiver of the right of withdrawal and the
// way to "Meine Käufe" (withdrawal button). AGB and Widerrufsbelehrung go
// along as attachments (legal-attachments.ts). `targetLink`: the event a
// "Weiteres Event" purchase created, linked below the details.
export function buildOrderConfirmationMail(
  input: {
    orderNumber: string;
    productLabel: string;
    target: string | null;
    targetLink?: string | null;
    amountCents: number;
    paidAt: Date;
    purchasesLink: string;
  },
  locale: Locale,
): Mail {
  const t = serverTranslator(locale, "mail");
  const details = [
    t("orderNumberLine", { orderNumber: input.orderNumber }),
    t("orderProductLine", { product: input.productLabel }),
    ...(input.target ? [t("orderTargetLine", { target: input.target })] : []),
    t("orderPriceLine", { price: formatPrice(input.amountCents, locale) }),
    t("orderVatLine", { vat: formatPrice(vatIncludedCents(input.amountCents), locale) }),
    t("orderDateLine", { date: formatDate(input.paidAt, locale) }),
  ];
  const seller = [
    t("orderSellerHeading"),
    LEGAL_INFO.businessName,
    t("orderSellerOwner", { name: LEGAL_INFO.name }),
    LEGAL_INFO.street,
    LEGAL_INFO.city,
  ];
  const text = [
    t("orderGreeting"),
    "",
    t("orderIntro"),
    "",
    ...details,
    ...(input.targetLink ? ["", t("orderEventLine", { link: input.targetLink })] : []),
    "",
    t("orderWaiver"),
    "",
    ...seller,
    "",
    t("orderAttachments"),
    "",
    t("orderPurchasesLine", { link: input.purchasesLink }),
  ].join("\n");
  const html = layout(
    paragraph(t("orderGreeting"), "font-weight:bold;font-size:18px") +
      paragraph(t("orderIntro")) +
      lines(details) +
      (input.targetLink ? `<p style="margin:0 0 16px">${button(input.targetLink, t("orderEventButton"), GREEN)}</p>` : "") +
      paragraph(t("orderWaiver")) +
      lines(seller, "font-size:14px;color:#52525b") +
      paragraph(t("orderAttachments"), "font-size:14px;color:#52525b") +
      `<p style="margin:0">${button(input.purchasesLink, t("orderPurchasesButton"), GREEN)}</p>`,
    locale,
  );
  return { subject: t("orderSubject", { orderNumber: input.orderNumber }), text, html };
}

// Receipt of a withdrawal ("Widerrufsbutton"): which purchase, when it came in
// and - only if the buyer chose one - the reason.
export function buildWithdrawalReceiptMail(
  input: { orderNumber: string; productLabel: string; receivedAt: Date; reason?: WithdrawalReason | null },
  locale: Locale,
): Mail {
  const t = serverTranslator(locale, "mail");
  const details = [
    t("orderNumberLine", { orderNumber: input.orderNumber }),
    t("orderProductLine", { product: input.productLabel }),
    t("withdrawalReceivedLine", { date: formatDate(input.receivedAt, locale, true) }),
    ...(input.reason ? [t("withdrawalReasonLine", { reason: t(REASON_KEYS[input.reason]) })] : []),
  ];
  const text = [t("withdrawalIntro"), "", ...details, "", t("withdrawalNext")].join("\n");
  const html = layout(
    paragraph(t("withdrawalIntro"), "font-weight:bold;font-size:18px") + lines(details) + paragraph(t("withdrawalNext")),
    locale,
  );
  return { subject: t("withdrawalSubject", { orderNumber: input.orderNumber }), text, html };
}

const ADMIN_TEXT = {
  no_effect: {
    subject: "Kauf ohne Wirkung - bitte erstatten",
    intro: "Dieser Kauf hatte keine Wirkung - bitte DIESEN Kauf im Stripe-Dashboard erstatten (nicht einen früheren Kauf desselben Produkts).",
  },
  withdrawal: {
    subject: "Widerruf eingegangen",
    intro: "Ein Käufer hat diesen Kauf über den Widerrufsbutton widerrufen - bitte prüfen und den Kauf gegebenenfalls im Stripe-Dashboard erstatten.",
  },
  amount_mismatch: {
    subject: "Betrag weicht vom Shop-Preis ab - bitte prüfen",
    intro: "Betrag oder Währung dieses Kaufs weichen vom Preis im Shop ab - bitte im Stripe-Dashboard prüfen.",
  },
} as const;

// The amount as paid: euros as usual, another currency in its smallest unit
// (Stripe's amount_total) with the currency code.
function amountText(amountCents: number | null, currency: string | null | undefined): string {
  if (amountCents === null) return "unbekannt";
  if (!currency || currency.toLowerCase() === "eur") return formatPrice(amountCents, "de");
  return `${amountCents} ${currency.toUpperCase()} (kleinste Einheit der Währung)`;
}

// The first line of the owner's withdrawal mail: that nothing was delivered
// (refund), the reason (refund to be checked) or that none was given (the
// waiver usually applies).
const ADMIN_REASON_LINES: Record<WithdrawalReason, string> = {
  not_working: "⚠️ Grund: Funktioniert nicht / wurde nicht freigeschaltet - Erstattung prüfen (zuerst nachbessern möglich)",
  no_parental_consent: "⚠️ Grund: Ohne Zustimmung der Eltern gekauft - Erstattung prüfen",
};
const ADMIN_NOT_DELIVERED_LINE = "⚠️ Leistung nicht erbracht - bitte erstatten";
const ADMIN_NO_REASON_LINE = "Kein Grund angegeben - Widerrufsrecht in der Regel erloschen (Verzicht beim Kauf)";

// To the owner (ADMIN_EMAIL, German only). An amount mismatch also names
// the currency and the shop price; a withdrawal leads with its reason.
export function buildPurchaseAdminMail(input: {
  kind: "no_effect" | "withdrawal" | "amount_mismatch";
  purchaseId: string;
  product: PurchaseProduct;
  amountCents: number | null;
  paymentIntentId: string | null;
  withNoBadge?: boolean;
  currency?: string | null;
  expectedCents?: number;
  reason?: WithdrawalReason | null;
  // Withdrawal of a purchase that delivered nothing (no effect, or no event
  // created): leads with the refund request instead of the waiver line.
  notDelivered?: boolean;
}): Mail {
  const { subject, intro } = ADMIN_TEXT[input.kind];
  const details = [
    `Bestellnummer: ${orderNumberOf(input.purchaseId)}`,
    `Kauf-ID: ${input.purchaseId}`,
    `Produkt: ${productLabel(input.product, "de", input.withNoBadge)}`,
    `Betrag: ${amountText(input.amountCents, input.currency)}`,
    ...(input.currency !== undefined ? [`Währung: ${input.currency?.toUpperCase() ?? "unbekannt"}`] : []),
    ...(input.expectedCents !== undefined ? [`Shop-Preis: ${formatPrice(input.expectedCents, "de")}`] : []),
    `Payment Intent: ${input.paymentIntentId ?? "unbekannt"}`,
  ];
  const leadLines: string[] = [];
  if (input.kind === "withdrawal") {
    if (input.notDelivered) leadLines.push(ADMIN_NOT_DELIVERED_LINE);
    if (input.reason) leadLines.push(ADMIN_REASON_LINES[input.reason]);
    else if (!input.notDelivered) leadLines.push(ADMIN_NO_REASON_LINE);
  }
  const text = [...leadLines, ...(leadLines.length ? [""] : []), intro, "", ...details].join("\n");
  const html = layout(
    leadLines.map((line) => paragraph(line, "font-weight:bold")).join("") +
      paragraph(intro, "font-weight:bold") +
      lines(details, "font-size:14px"),
    "de",
  );
  return { subject: `${subject} (${orderNumberOf(input.purchaseId)})`, text, html };
}

// Daily reminder to the owner (German): every paid purchase that had no
// effect and is not refunded yet. Sent again each day until the refund
// webhook has marked them refunded.
export function buildNoEffectDigestMail(
  purchases: {
    purchaseId: string;
    product: PurchaseProduct;
    withNoBadge?: boolean;
    amountCents: number | null;
    currency: string | null;
    paymentIntentId: string | null;
    paidAt: Date | null;
  }[],
): Mail {
  const intro = `${purchases.length === 1 ? "Ein Kauf hatte" : `${purchases.length} Käufe hatten`} keine Wirkung und ${purchases.length === 1 ? "ist" : "sind"} noch nicht erstattet - bitte im Stripe-Dashboard erstatten. Diese Erinnerung kommt täglich, bis alle erstattet sind.`;
  const blocks = purchases.map((purchase) => [
    `Kauf-ID: ${purchase.purchaseId}`,
    `Produkt: ${productLabel(purchase.product, "de", purchase.withNoBadge)}`,
    `Betrag: ${amountText(purchase.amountCents, purchase.currency)}`,
    `Payment Intent: ${purchase.paymentIntentId ?? "unbekannt"}`,
    `Bezahlt am: ${purchase.paidAt ? formatDate(purchase.paidAt, "de", true) : "unbekannt"}`,
  ]);
  const text = [intro, ...blocks.flatMap((block) => ["", ...block])].join("\n");
  const html = layout(
    paragraph(intro, "font-weight:bold") + blocks.map((block) => lines(block, "font-size:14px")).join(""),
    "de",
  );
  return { subject: `Käufe ohne Wirkung - bitte erstatten (${purchases.length})`, text, html };
}
