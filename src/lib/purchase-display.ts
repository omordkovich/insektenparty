import type { CheckoutReturn, PurchaseItem } from "@/services/checkout-service";

// Message keys (namespace "auth") for the "Meine Käufe" list.
export const PURCHASE_PRODUCT_KEYS = {
  paid_event: "purchaseProductPaidEvent",
  event_upgrade: "purchaseProductEventUpgrade",
  theme: "purchaseProductTheme",
  no_badge: "purchaseProductNoBadge",
} as const satisfies Record<PurchaseItem["product"], string>;

export type PurchaseStatusKey =
  | "purchaseStatusPaid"
  | "purchaseStatusRefunded"
  | "purchaseStatusWithdrawn";

// A refund wins over a withdrawal request (money is already back); a
// withdrawal request is shown until the refund happens.
export function purchaseStatusKey(
  item: Pick<PurchaseItem, "status" | "withdrawalRequestedAt">,
): PurchaseStatusKey {
  if (item.status === "refunded") return "purchaseStatusRefunded";
  if (item.withdrawalRequestedAt) return "purchaseStatusWithdrawn";
  return "purchaseStatusPaid";
}

// What the notice after a purchase says ("checkout" namespace): "created" is
// the new event's page (?kauf=neu). A further event that comes back paid but
// without its event (still being created by the webhook, or creating failed)
// must not claim to be ready - the start page goes to the event when it is.
export function checkoutNoticeKey(
  result: CheckoutReturn | { status: "created" },
): "paid" | "paidEventPending" | "paidCredit" | "paidNoEffect" | "eventCreated" | "pending" | "cancelled" {
  if (result.status === "created") return "eventCreated";
  if (result.status === "pending") return "pending";
  if (result.status === "cancelled") return "cancelled";
  if (result.fulfillment === "credit") return "paidCredit";
  if (result.fulfillment === "no_effect") return "paidNoEffect";
  return result.product === "paid_event" && !result.eventSlug ? "paidEventPending" : "paid";
}
