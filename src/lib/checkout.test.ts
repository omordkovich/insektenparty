import { describe, expect, it } from "vitest";
import {
  checkoutOrigin,
  checkoutUrls,
  fulfillmentFor,
  fulfillmentResult,
  lookupKeyFor,
  priceMatches,
  refundRollback,
  REFUND_FALLBACK_THEME,
  vatIncludedCents,
  isWithdrawalReason,
  withdrawalOpen,
  withoutCheckoutParam,
  type FulfillmentState,
} from "./checkout";

describe("lookupKeyFor", () => {
  it("maps event_upgrade to paid_event, others stay", () => {
    expect(lookupKeyFor("event_upgrade")).toBe("paid_event");
    expect(lookupKeyFor("paid_event")).toBe("paid_event");
    expect(lookupKeyFor("theme")).toBe("theme");
    expect(lookupKeyFor("no_badge")).toBe("no_badge");
  });
});

describe("priceMatches", () => {
  it("accepts the catalog price in eur", () => {
    expect(priceMatches("event_upgrade", { unit_amount: 299, currency: "eur" })).toBe(true);
    expect(priceMatches("theme", { unit_amount: 99, currency: "EUR" })).toBe(true);
  });
  it("rejects a wrong amount, currency or missing amount", () => {
    expect(priceMatches("event_upgrade", { unit_amount: 249, currency: "eur" })).toBe(false);
    expect(priceMatches("event_upgrade", { unit_amount: 299, currency: "usd" })).toBe(false);
    expect(priceMatches("event_upgrade", { unit_amount: null, currency: "eur" })).toBe(false);
  });
});

describe("checkoutUrls", () => {
  const site = "https://gastzilla.de";
  it("builds success and cancel urls for a plain path", () => {
    expect(checkoutUrls("/event/abc", site)).toEqual({
      successUrl: "https://gastzilla.de/event/abc?kauf={CHECKOUT_SESSION_ID}",
      cancelUrl: "https://gastzilla.de/event/abc?kauf=abgebrochen",
    });
  });
  it("appends with & and drops the query on cancel", () => {
    const urls = checkoutUrls("/?design=disco&event=paid", site);
    expect(urls?.successUrl).toBe("https://gastzilla.de/?design=disco&event=paid&kauf={CHECKOUT_SESSION_ID}");
    expect(urls?.cancelUrl).toBe("https://gastzilla.de/?kauf=abgebrochen");
  });
  it("strips a trailing slash from the site url", () => {
    expect(checkoutUrls("/event/abc", "https://gastzilla.de/")?.cancelUrl).toBe(
      "https://gastzilla.de/event/abc?kauf=abgebrochen",
    );
  });
  it("rejects unsafe return paths", () => {
    expect(checkoutUrls("//evil.com", site)).toBeNull();
    expect(checkoutUrls("https://evil.com", site)).toBeNull();
  });
});

describe("checkoutOrigin", () => {
  const site = "https://gastzilla.de";
  it("accepts the site's own origin", () => {
    expect(checkoutOrigin("https://gastzilla.de", site, true)).toBe("https://gastzilla.de");
  });
  it("accepts localhost and 127.0.0.1 outside production", () => {
    expect(checkoutOrigin("http://localhost:3000", site, false)).toBe("http://localhost:3000");
    expect(checkoutOrigin("http://127.0.0.1:3000", site, false)).toBe("http://127.0.0.1:3000");
  });
  it("rejects localhost in production", () => {
    expect(checkoutOrigin("http://localhost:3000", site, true)).toBe(site);
  });
  it("falls back to the site for a foreign, broken or missing origin", () => {
    expect(checkoutOrigin("https://evil.com", site, false)).toBe(site);
    expect(checkoutOrigin("https://localhost.evil.com", site, false)).toBe(site);
    expect(checkoutOrigin("not a url", site, false)).toBe(site);
    expect(checkoutOrigin(undefined, site, false)).toBe(site);
  });
});

describe("withoutCheckoutParam", () => {
  it("keeps a path without query as it is", () => {
    expect(withoutCheckoutParam("/event/abc", "")).toBe("/event/abc");
  });
  it("drops only the kauf parameter", () => {
    expect(withoutCheckoutParam("/", "?design=disco&event=paid&kauf=cs_test_123")).toBe("/?design=disco&event=paid");
    expect(withoutCheckoutParam("/event/abc", "?kauf=abgebrochen")).toBe("/event/abc");
    expect(withoutCheckoutParam("/en", "?kauf=cs_1&design=disco")).toBe("/en?design=disco");
  });
  it("accepts the search with or without the leading question mark", () => {
    expect(withoutCheckoutParam("/", "design=disco")).toBe("/?design=disco");
  });
});

describe("fulfillmentFor", () => {
  const ok: FulfillmentState = {
    buyerExists: true,
    eventOver: false,
    event: { ownerId: "u1", plan: "free", badgeHidden: false },
    themeOwned: false,
  };
  const noEvent: FulfillmentState = { ...ok, event: null };

  it("paid_event adds credit", () => {
    expect(fulfillmentFor("paid_event", "u1", noEvent)).toBe("add_credit");
  });
  it("event_upgrade upgrades an own free running event", () => {
    expect(fulfillmentFor("event_upgrade", "u1", ok)).toBe("upgrade_event");
  });
  it("event_upgrade falls back to credit when the event is gone, over, paid or foreign", () => {
    expect(fulfillmentFor("event_upgrade", "u1", noEvent)).toBe("credit_instead");
    expect(fulfillmentFor("event_upgrade", "u1", { ...ok, eventOver: true })).toBe("credit_instead");
    expect(
      fulfillmentFor("event_upgrade", "u1", { ...ok, event: { ownerId: "u1", plan: "paid", badgeHidden: false } }),
    ).toBe("credit_instead");
    expect(
      fulfillmentFor("event_upgrade", "u1", { ...ok, event: { ownerId: "u2", plan: "free", badgeHidden: false } }),
    ).toBe("credit_instead");
  });
  it("theme unlocks unless already owned", () => {
    expect(fulfillmentFor("theme", "u1", ok)).toBe("unlock_theme");
    expect(fulfillmentFor("theme", "u1", { ...ok, themeOwned: true })).toBe("no_effect");
  });
  it("no_badge hides the badge on an own running event with a visible badge", () => {
    expect(fulfillmentFor("no_badge", "u1", ok)).toBe("hide_badge");
  });
  it("no_badge has no effect otherwise", () => {
    expect(fulfillmentFor("no_badge", "u1", noEvent)).toBe("no_effect");
    expect(fulfillmentFor("no_badge", "u1", { ...ok, eventOver: true })).toBe("no_effect");
    expect(
      fulfillmentFor("no_badge", "u1", { ...ok, event: { ownerId: "u2", plan: "free", badgeHidden: false } }),
    ).toBe("no_effect");
    expect(
      fulfillmentFor("no_badge", "u1", { ...ok, event: { ownerId: "u1", plan: "free", badgeHidden: true } }),
    ).toBe("no_effect");
  });
  it("a missing buyer means no effect for every product", () => {
    for (const product of ["paid_event", "event_upgrade", "theme", "no_badge"] as const) {
      expect(fulfillmentFor(product, null, ok)).toBe("no_effect");
      expect(fulfillmentFor(product, "u1", { ...ok, buyerExists: false })).toBe("no_effect");
    }
  });
});

describe("fulfillmentResult", () => {
  it("maps actions to ledger results", () => {
    expect(fulfillmentResult("credit_instead")).toBe("credit");
    expect(fulfillmentResult("no_effect")).toBe("no_effect");
    for (const action of ["add_credit", "upgrade_event", "unlock_theme", "hide_badge"] as const) {
      expect(fulfillmentResult(action)).toBe("unlocked");
    }
  });
});

describe("withdrawalOpen", () => {
  const paidAt = new Date("2026-12-01T10:00:00Z");
  it("is open at 13 d 23 h", () => {
    expect(withdrawalOpen(paidAt, new Date(paidAt.getTime() + (13 * 24 + 23) * 3600_000))).toBe(true);
  });
  it("is closed at exactly 14 d", () => {
    expect(withdrawalOpen(paidAt, new Date(paidAt.getTime() + 14 * 24 * 3600_000))).toBe(false);
  });
});

describe("vatIncludedCents", () => {
  it("computes the 19 percent share of a gross price", () => {
    expect(vatIncludedCents(299)).toBe(48);
    expect(vatIncludedCents(99)).toBe(16);
  });
});

describe("isWithdrawalReason", () => {
  it("accepts exactly the two reasons that can oblige a refund", () => {
    expect(isWithdrawalReason("not_working")).toBe(true);
    expect(isWithdrawalReason("no_parental_consent")).toBe(true);
  });
  it("rejects everything else", () => {
    for (const value of ["", "other", "NOT_WORKING", null, undefined, 1, {}, ["not_working"]]) {
      expect(isWithdrawalReason(value)).toBe(false);
    }
  });
});

describe("refundRollback", () => {
  const row = (id: string, feature: string, consumedEventId: string | null = null) => ({ id, feature, consumedEventId });

  it("takes back a design and names it so events using it can be reset", () => {
    expect(refundRollback([row("e1", "theme:halloweenclay")])).toEqual({
      entitlementIds: ["e1"],
      deleteEventIds: [],
      showBadgeEventIds: [],
      removedThemes: ["halloweenclay"],
    });
  });

  it("deletes the event a paid event purchase created or upgraded", () => {
    expect(refundRollback([row("e1", "paid_event", "ev1")])).toEqual({
      entitlementIds: ["e1"],
      deleteEventIds: ["ev1"],
      showBadgeEventIds: [],
      removedThemes: [],
    });
  });

  it("only removes a credit that was never used", () => {
    expect(refundRollback([row("e1", "paid_event")]).deleteEventIds).toEqual([]);
    expect(refundRollback([row("e1", "paid_event")]).entitlementIds).toEqual(["e1"]);
  });

  it("shows the GASTZILLA badge again", () => {
    expect(refundRollback([row("e1", "no_badge", "ev1")])).toEqual({
      entitlementIds: ["e1"],
      deleteEventIds: [],
      showBadgeEventIds: ["ev1"],
      removedThemes: [],
    });
  });

  it("leaves other ledger rows and unknown designs alone", () => {
    expect(refundRollback([row("e1", "free_event"), row("e2", "theme:gibtsnicht")])).toEqual({
      entitlementIds: ["e2"],
      deleteEventIds: [],
      showBadgeEventIds: [],
      removedThemes: [],
    });
  });

  it("falls back to a free colour design", () => {
    expect(REFUND_FALLBACK_THEME).toBe("weiss");
  });
});
