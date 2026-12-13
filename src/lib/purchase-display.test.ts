import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import ru from "../../messages/ru.json";
import { checkoutNoticeKey, PURCHASE_PRODUCT_KEYS, purchaseStatusKey } from "./purchase-display";

describe("PURCHASE_PRODUCT_KEYS", () => {
  // paid_event buys a further event (a credit), event_upgrade unlocks an
  // existing one.
  it.each([
    ["de", de, "Weiteres Event", "Event freischalten"],
    ["en", en, "Additional event", "Unlock event"],
    ["ru", ru, "Дополнительное мероприятие", "Разблокировка мероприятия"],
  ])("labels paid_event and event_upgrade the right way round (%s)", (_locale, messages, paidEvent, upgrade) => {
    const auth = messages.auth as Record<string, string>;
    expect(auth[PURCHASE_PRODUCT_KEYS.paid_event]).toBe(paidEvent);
    expect(auth[PURCHASE_PRODUCT_KEYS.event_upgrade]).toBe(upgrade);
  });
});

describe("purchaseStatusKey", () => {
  it("is paid for a plain paid purchase", () => {
    expect(purchaseStatusKey({ status: "paid", withdrawalRequestedAt: null })).toBe(
      "purchaseStatusPaid",
    );
  });

  it("shows a withdrawal request while the purchase is still paid", () => {
    expect(
      purchaseStatusKey({ status: "paid", withdrawalRequestedAt: "2026-12-09T10:00:00Z" }),
    ).toBe("purchaseStatusWithdrawn");
  });

  it("prefers refunded over a withdrawal request", () => {
    expect(
      purchaseStatusKey({ status: "refunded", withdrawalRequestedAt: "2026-12-09T10:00:00Z" }),
    ).toBe("purchaseStatusRefunded");
  });
});

describe("checkoutNoticeKey", () => {
  it("says unlocked for a design, a badge or an upgraded event", () => {
    for (const product of ["theme", "no_badge", "event_upgrade"] as const) {
      expect(checkoutNoticeKey({ status: "paid", product, fulfillment: "unlocked" })).toBe("paid");
    }
  });

  it("does not claim a further event is ready while it has no event yet", () => {
    expect(checkoutNoticeKey({ status: "paid", product: "paid_event", fulfillment: "unlocked" })).toBe("paidEventPending");
  });

  it("covers the other results", () => {
    expect(checkoutNoticeKey({ status: "paid", product: "event_upgrade", fulfillment: "credit" })).toBe("paidCredit");
    expect(checkoutNoticeKey({ status: "paid", product: "paid_event", fulfillment: "no_effect" })).toBe("paidNoEffect");
    expect(checkoutNoticeKey({ status: "created" })).toBe("eventCreated");
    expect(checkoutNoticeKey({ status: "pending" })).toBe("pending");
    expect(checkoutNoticeKey({ status: "cancelled" })).toBe("cancelled");
  });

  it.each([
    ["de", de],
    ["en", en],
    ["ru", ru],
  ])("has every notice text (%s)", (_locale, messages) => {
    const checkout = messages.checkout as Record<string, unknown>;
    for (const key of ["paid", "paidEventPending", "paidCredit", "paidNoEffect", "eventCreated", "pending", "cancelled"]) {
      expect(typeof checkout[key]).toBe("string");
    }
  });
});
