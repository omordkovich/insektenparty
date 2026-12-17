import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { err } from "@/i18n/errors";

const pricesList = vi.fn();
const sessionsCreate = vi.fn();
const sessionsRetrieve = vi.fn();
const taxRatesList = vi.fn();
const invoicesRetrieve = vi.fn();
vi.mock("@/lib/stripe", () => ({
  getStripe: vi.fn(() => ({
    prices: { list: pricesList },
    checkout: { sessions: { create: sessionsCreate, retrieve: sessionsRetrieve } },
    taxRates: { list: taxRatesList },
    invoices: { retrieve: invoicesRetrieve },
  })),
  stripeLivemode: vi.fn(() => false),
}));
vi.mock("@/repositories/checkout-repository", () => ({
  insertPendingPurchase: vi.fn(async () => "purchase-1"),
  setPurchaseSession: vi.fn(async () => undefined),
  deletePurchase: vi.fn(async () => undefined),
  getPurchase: vi.fn(),
  getPurchaseBySession: vi.fn(),
  fulfillPurchase: vi.fn(),
  markPurchaseExpired: vi.fn(async () => undefined),
  refundPurchase: vi.fn(),
  listPurchases: vi.fn(),
  requestWithdrawal: vi.fn(),
  markConfirmationSent: vi.fn(async () => undefined),
  getPaidWithoutConfirmation: vi.fn(async () => []),
  getPaidWithoutEffect: vi.fn(async () => []),
  getEventCreatedByPurchase: vi.fn(async () => undefined),
  isPurchaseCreditConsumed: vi.fn(async () => false),
  hidePurchasedEventBadge: vi.fn(async () => true),
}));
vi.mock("@/lib/cloudinary-logo", () => ({ destroyLogo: vi.fn(async () => undefined) }));
vi.mock("@/services/event-service", () => ({
  createEventForOwner: vi.fn(async () => ({ ok: true, data: { slug: "mein-event-ab12" } })),
}));
vi.mock("@/repositories/user-repository", () => ({
  getUserContact: vi.fn(async () => ({ name: "Anna", email: "anna@example.com", locale: "en", feedbackMails: true })),
}));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn(async () => undefined) }));
vi.mock("@/lib/legal-attachments", () => ({
  legalAttachments: vi.fn(() => [{ filename: "AGB.html", content: "<p>AGB</p>", contentType: "text/html" }]),
}));
vi.mock("@/repositories/purchase-repository", () => ({
  getEventBadgeHidden: vi.fn(async () => false),
}));
vi.mock("@/repositories/event-repository", () => ({
  getEventPlanInfo: vi.fn(async () => ({ ownerId: "user-1", plan: "free", createdOn: "2026-10-01" })),
  getEventForNotification: vi.fn(async () => ({ ownerId: "user-1", title: "Sommerfest", slug: "sommerfest" })),
}));
vi.mock("@/services/event-lifecycle-service", () => ({
  denyIfOver: vi.fn(async () => null),
  getEventLifecycle: vi.fn(async () => ({ stichtag: "2027-01-01", stage: "active", deletionDate: "2027-02-01" })),
}));
vi.mock("@/services/entitlement-service", () => ({
  getUserEntitlements: vi.fn(async () => ({ unlockedThemes: ["weiss"], freeEventAvailable: true, eventCredits: 0 })),
}));

const { startCheckout, resetPriceCacheForTests, fulfillCheckout, handleStripeEvent, completeCheckoutReturn, sendOrderConfirmation, sendMissingConfirmations, sendNoEffectReminder, listMyPurchases, withdrawPurchase, getPurchaseInvoiceUrl, resetTaxRateCacheForTests } =
  await import("@/services/checkout-service");
const repo = await import("@/repositories/checkout-repository");
const purchaseRepo = await import("@/repositories/purchase-repository");
const { getEventForNotification, getEventPlanInfo } = await import("@/repositories/event-repository");
const { denyIfOver, getEventLifecycle } = await import("@/services/event-lifecycle-service");
const { getUserContact } = await import("@/repositories/user-repository");
const { sendEmail } = await import("@/lib/email");
const { destroyLogo } = await import("@/lib/cloudinary-logo");
const { stripeLivemode } = await import("@/lib/stripe");
const { PRODUCTS: CATALOG } = await import("@/lib/products");
const { getUserEntitlements } = await import("@/services/entitlement-service");
const { PREMIUM_THEMES, themeLabel: THEME_LABEL } = await import("@/lib/theme-presets");
const { createEventForOwner } = await import("@/services/event-service");
const { LEGAL_INFO } = await import("@/lib/legal-info");
const themeLabelOf = (theme: (typeof PREMIUM_THEMES)[number]) =>
  // English: the account language of the mocked buyer.
  THEME_LABEL(theme, "en");

const EVENT_ID = "0b5c1f0e-6a43-4a35-9d3b-2f8f6f1d3c11";
const USER = { id: "user-1", email: "a@example.com" };
const THEME = PREMIUM_THEMES[0];
const base = { returnPath: "/dashboard", consentWaiver: true, consentMinor: true };
const fail = (status: number, key: Parameters<typeof err>[0]) => ({ ok: false, status, error: err(key) });
const TAX_RATE_DE = { id: "txr_de", percentage: 19, inclusive: true, active: true, country: "DE", jurisdiction: "DE" };

beforeEach(() => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_123");
  pricesList.mockResolvedValue({ data: [{ id: "price_1", unit_amount: 299, currency: "eur" }] });
  sessionsCreate.mockResolvedValue({ id: "cs_1", url: "https://checkout.stripe.com/c/cs_1" });
  taxRatesList.mockResolvedValue({ data: [TAX_RATE_DE] });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  resetPriceCacheForTests();
  resetTaxRateCacheForTests();
  vi.mocked(getEventPlanInfo).mockResolvedValue({ ownerId: "user-1", plan: "free", createdOn: "2026-10-01" });
  vi.mocked(denyIfOver).mockResolvedValue(null);
  vi.mocked(purchaseRepo.getEventBadgeHidden).mockResolvedValue(false);
  vi.mocked(getUserEntitlements).mockResolvedValue({
    unlockedThemes: ["weiss"],
    freeEventAvailable: true,
    eventCredits: 0,
  } as never);
});

describe("startCheckout - request", () => {
  it.each([{}, { consentWaiver: true }, { consentMinor: true }, { consentWaiver: false, consentMinor: true }, { consentWaiver: "true", consentMinor: true }])(
    "needs both consents (%j)",
    async (consent) => {
      const body = { product: "paid_event", returnPath: "/dashboard", ...consent };
      expect(await startCheckout(USER, body, "de")).toEqual(fail(400, "checkoutConsentRequired"));
    },
  );

  it("rejects an unsafe return path", async () => {
    expect(await startCheckout(USER, { ...base, product: "paid_event", returnPath: "https://evil.com" }, "de")).toEqual(
      fail(400, "invalidRequest"),
    );
  });

  it("rejects a return path longer than 500 characters before anything else", async () => {
    const long = `/${"a".repeat(500)}`;
    expect(await startCheckout(USER, { product: "gold", returnPath: long }, "de")).toEqual(fail(400, "invalidRequest"));
    expect(await startCheckout(USER, { ...base, product: "paid_event", returnPath: long }, "de")).toEqual(
      fail(400, "invalidRequest"),
    );
    expect(await startCheckout(USER, { ...base, product: "paid_event", returnPath: long.slice(0, 500) }, "de")).toMatchObject({
      ok: true,
    });
  });

  it("rejects a body that is not an object and unknown products", async () => {
    expect(await startCheckout(USER, "x", "de")).toEqual(fail(400, "invalidRequest"));
    expect(await startCheckout(USER, { ...base, product: "gold" }, "de")).toEqual(fail(400, "unknownProduct"));
  });

  it("is unavailable unless payments run through Stripe", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    vi.stubEnv("PAYMENTS_DUMMY", "true");
    expect(await startCheckout(USER, { ...base, product: "paid_event" }, "de")).toEqual(fail(403, "purchasesUnavailable"));
  });
});

describe("startCheckout - targets", () => {
  it("404 for somebody else's event", async () => {
    vi.mocked(getEventPlanInfo).mockResolvedValue({ ownerId: "other", plan: "free", createdOn: "2026-10-01" });
    expect(await startCheckout(USER, { ...base, product: "no_badge", eventId: EVENT_ID }, "de")).toEqual(fail(404, "eventNotFound"));
  });

  it("409 when the event is over", async () => {
    vi.mocked(denyIfOver).mockResolvedValue({ ok: false, status: 409, error: err("eventOver") } as never);
    const result = await startCheckout(USER, { ...base, product: "no_badge", eventId: EVENT_ID }, "de");
    expect(result).toMatchObject({ ok: false, status: 409, error: err("eventOver") });
  });

  it("409 when an upgrade targets a paid event", async () => {
    vi.mocked(getEventPlanInfo).mockResolvedValue({ ownerId: "user-1", plan: "paid", createdOn: "2026-10-01" });
    expect(await startCheckout(USER, { ...base, product: "event_upgrade", eventId: EVENT_ID }, "de")).toEqual(
      fail(409, "alreadyUnlocked"),
    );
  });

  it("409 for an owned or free theme", async () => {
    vi.mocked(getUserEntitlements).mockResolvedValue({ unlockedThemes: [THEME], eventCredits: 0 } as never);
    expect(await startCheckout(USER, { ...base, product: "theme", theme: THEME }, "de")).toEqual(fail(409, "alreadyUnlocked"));
    expect(await startCheckout(USER, { ...base, product: "theme", theme: "weiss" }, "de")).toEqual(fail(409, "alreadyUnlocked"));
  });

  it("400 for an unknown theme", async () => {
    expect(await startCheckout(USER, { ...base, product: "theme", theme: "nope" }, "de")).toEqual(fail(400, "invalidTheme"));
  });

  it("409 when the badge is already hidden", async () => {
    vi.mocked(purchaseRepo.getEventBadgeHidden).mockResolvedValue(true);
    expect(await startCheckout(USER, { ...base, product: "no_badge", eventId: EVENT_ID }, "de")).toEqual(
      fail(409, "alreadyUnlocked"),
    );
  });

  it("an upgrade with a credit left says to use it", async () => {
    vi.mocked(getUserEntitlements).mockResolvedValue({ unlockedThemes: [], eventCredits: 1 } as never);
    expect(await startCheckout(USER, { ...base, product: "event_upgrade", eventId: EVENT_ID }, "de")).toEqual(
      fail(409, "useCreditFirst"),
    );
  });

  it("a paid event can be bought while credits are left", async () => {
    vi.mocked(getUserEntitlements).mockResolvedValue({ unlockedThemes: [], eventCredits: 2 } as never);
    expect(await startCheckout(USER, { ...base, product: "paid_event" }, "de")).toMatchObject({ ok: true });
  });

  it("stores the design wish of a paid event, any theme", async () => {
    vi.mocked(getUserEntitlements).mockResolvedValue({ unlockedThemes: ["weiss"], eventCredits: 0 } as never);
    expect(await startCheckout(USER, { ...base, product: "paid_event", theme: THEME }, "de")).toMatchObject({ ok: true });
    expect(vi.mocked(repo.insertPendingPurchase).mock.calls[0][0]).toMatchObject({ product: "paid_event", theme: THEME });
    expect(await startCheckout(USER, { ...base, product: "paid_event", theme: "schwarz" }, "de")).toMatchObject({ ok: true });
    expect(vi.mocked(repo.insertPendingPurchase).mock.calls[1][0]).toMatchObject({ theme: "schwarz" });
  });

  it("a paid event without a design wish stores no theme", async () => {
    expect(await startCheckout(USER, { ...base, product: "paid_event" }, "de")).toMatchObject({ ok: true });
    expect(vi.mocked(repo.insertPendingPurchase).mock.calls[0][0]).toMatchObject({ theme: null, eventId: null });
  });

  it("400 for a paid event with an unknown design wish", async () => {
    const result = await startCheckout(USER, { ...base, product: "paid_event", theme: "gold" }, "de");
    expect(result).toMatchObject({ ok: false, status: 400 });
    expect(repo.insertPendingPurchase).not.toHaveBeenCalled();
  });
});

describe("startCheckout - Stripe", () => {
  it("503 on a price mismatch, nothing inserted", async () => {
    pricesList.mockResolvedValue({ data: [{ id: "price_1", unit_amount: 249, currency: "eur" }] });
    expect(await startCheckout(USER, { ...base, product: "paid_event" }, "de")).toEqual(fail(503, "checkoutUnavailable"));
    expect(repo.insertPendingPurchase).not.toHaveBeenCalled();
  });

  it("503 when the price lookup throws", async () => {
    pricesList.mockRejectedValue(new Error("down"));
    expect(await startCheckout(USER, { ...base, product: "paid_event" }, "de")).toEqual(fail(503, "checkoutUnavailable"));
    expect(repo.insertPendingPurchase).not.toHaveBeenCalled();
  });

  it("503 and the pending purchase removed when Stripe returns a session without url", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    sessionsCreate.mockResolvedValueOnce({ id: "cs_1", url: null });
    expect(await startCheckout(USER, { ...base, product: "paid_event" }, "de")).toEqual(fail(503, "checkoutUnavailable"));
    expect(repo.deletePurchase).toHaveBeenCalledWith("purchase-1");
    expect(repo.setPurchaseSession).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("503 when no price exists", async () => {
    pricesList.mockResolvedValue({ data: [] });
    expect(await startCheckout(USER, { ...base, product: "paid_event" }, "de")).toEqual(fail(503, "checkoutUnavailable"));
  });

  it("creates the session and returns its url", async () => {
    const result = await startCheckout(USER, { ...base, product: "event_upgrade", eventId: EVENT_ID }, "ru");
    expect(result).toEqual({ ok: true, data: { url: "https://checkout.stripe.com/c/cs_1" } });
    expect(pricesList).toHaveBeenCalledWith({ lookup_keys: ["paid_event"], active: true });
    expect(repo.insertPendingPurchase).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-1",
        product: "event_upgrade",
        eventId: EVENT_ID,
        theme: null,
        returnPath: "/dashboard",
        locale: "ru",
        livemode: false,
        consentAt: expect.any(Date),
      }),
    );
    const params = sessionsCreate.mock.calls[0][0];
    expect(params).toMatchObject({
      mode: "payment",
      line_items: [{ price: "price_1", quantity: 1 }],
      customer_email: "a@example.com",
      client_reference_id: "user-1",
      metadata: { purchase_id: "purchase-1" },
      payment_intent_data: { statement_descriptor_suffix: "GASTZILLA", metadata: { purchase_id: "purchase-1" } },
      locale: "ru",
      success_url: "https://gastzilla.de/dashboard?kauf={CHECKOUT_SESSION_ID}",
      cancel_url: "https://gastzilla.de/dashboard?kauf=abgebrochen",
    });
    expect(params).not.toHaveProperty("automatic_tax");
    expect(params).not.toHaveProperty("payment_method_types");
    expect(params.adaptive_pricing).toEqual({ enabled: false });
    const inThirtyTwoMin = Math.floor(Date.now() / 1000) + 32 * 60;
    expect(Math.abs(params.expires_at - inThirtyTwoMin)).toBeLessThan(5);
    expect(repo.setPurchaseSession).toHaveBeenCalledWith("purchase-1", "cs_1");
  });

  it("omits customer_email without an address and buys a theme", async () => {
    pricesList.mockResolvedValue({ data: [{ id: "price_t", unit_amount: 99, currency: "eur" }] });
    await startCheckout({ id: "user-1", email: null }, { ...base, product: "theme", theme: THEME }, "en");
    expect(sessionsCreate.mock.calls[0][0]).not.toHaveProperty("customer_email");
    expect(pricesList).toHaveBeenCalledWith({ lookup_keys: ["theme"], active: true });
    expect(repo.insertPendingPurchase).toHaveBeenCalledWith(expect.objectContaining({ product: "theme", theme: THEME }));
  });

  it("returns to localhost outside production", async () => {
    await startCheckout(USER, { ...base, product: "paid_event" }, "de", "http://localhost:3000");
    expect(sessionsCreate.mock.calls[0][0]).toMatchObject({
      success_url: "http://localhost:3000/dashboard?kauf={CHECKOUT_SESSION_ID}",
      cancel_url: "http://localhost:3000/dashboard?kauf=abgebrochen",
    });
  });

  it("returns to the site instead of localhost in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await startCheckout(USER, { ...base, product: "paid_event" }, "de", "http://localhost:3000");
    expect(sessionsCreate.mock.calls[0][0].success_url).toBe("https://gastzilla.de/dashboard?kauf={CHECKOUT_SESSION_ID}");
  });

  it("returns to the site for a foreign origin", async () => {
    await startCheckout(USER, { ...base, product: "paid_event" }, "de", "https://evil.example");
    expect(sessionsCreate.mock.calls[0][0].cancel_url).toBe("https://gastzilla.de/dashboard?kauf=abgebrochen");
  });

  it("caches the price between checkouts", async () => {
    await startCheckout(USER, { ...base, product: "paid_event" }, "de");
    await startCheckout(USER, { ...base, product: "paid_event" }, "de");
    expect(pricesList).toHaveBeenCalledTimes(1);
  });

  it("deletes the pending purchase and returns 503 when the session fails", async () => {
    sessionsCreate.mockRejectedValue(new Error("boom"));
    expect(await startCheckout(USER, { ...base, product: "paid_event" }, "de")).toEqual(fail(503, "checkoutUnavailable"));
    expect(repo.deletePurchase).toHaveBeenCalledWith("purchase-1");
    expect(repo.setPurchaseSession).not.toHaveBeenCalled();
  });
});

describe("startCheckout - invoice", () => {
  const SELLER = `${LEGAL_INFO.businessName} · Inh. ${LEGAL_INFO.name} · ${LEGAL_INFO.street} · ${LEGAL_INFO.city}`;
  const checkout = () => startCheckout(USER, { ...base, product: "paid_event" }, "de");

  it("asks Stripe for an invoice with the seller footer and the 19 % inclusive tax rate", async () => {
    expect(await checkout()).toMatchObject({ ok: true });
    expect(taxRatesList).toHaveBeenCalledWith({ active: true, inclusive: true, limit: 100 });
    const params = sessionsCreate.mock.calls[0][0];
    expect(params.invoice_creation).toEqual({
      enabled: true,
      invoice_data: { description: "Weiteres Event", footer: SELLER, metadata: { purchase_id: "purchase-1" } },
    });
    expect(SELLER).toBe("BALODEC · Inh. Oleg Mordkovich · Am Mutzbach 24 · 51069 Köln");
    expect(params.line_items).toEqual([{ price: "price_1", quantity: 1, tax_rates: ["txr_de"] }]);
  });

  it.each([
    ["paid_event", {}, "Weiteres Event"],
    ["event_upgrade", { eventId: EVENT_ID }, "Event freischalten - Sommerfest"],
    ["no_badge", { eventId: EVENT_ID }, "Event-Seite ohne „made with Gastzilla“-Logo - Sommerfest"],
    ["theme", { theme: THEME }, `Design „${THEME_LABEL(THEME, "de")}“`],
  ] as const)("describes the %s invoice in German", async (product, extra, description) => {
    pricesList.mockResolvedValue({ data: [{ id: "price_1", unit_amount: CATALOG[product === "event_upgrade" ? "paid_event" : product].priceCents, currency: "eur" }] });
    expect(await startCheckout(USER, { ...base, product, ...extra }, "en")).toMatchObject({ ok: true });
    expect(sessionsCreate.mock.calls[0][0].invoice_creation.invoice_data.description).toBe(description);
  });

  it("describes the invoice without the event title when it cannot be loaded", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    pricesList.mockResolvedValue({ data: [{ id: "price_1", unit_amount: CATALOG.no_badge.priceCents, currency: "eur" }] });
    vi.mocked(getEventForNotification).mockRejectedValueOnce(new Error("db down"));
    expect(await startCheckout(USER, { ...base, product: "no_badge", eventId: EVENT_ID }, "de")).toMatchObject({ ok: true });
    expect(sessionsCreate.mock.calls[0][0].invoice_creation.invoice_data.description).toBe(
      "Event-Seite ohne „made with Gastzilla“-Logo",
    );
    warn.mockRestore();
  });

  it("prefers the German rate and skips rates that are not 19 % inclusive", async () => {
    taxRatesList.mockResolvedValue({
      data: [
        { id: "txr_7", percentage: 7, inclusive: true, active: true, country: "DE", jurisdiction: null },
        { id: "txr_excl", percentage: 19, inclusive: false, active: true, country: "DE", jurisdiction: null },
        { id: "txr_any", percentage: 19, inclusive: true, active: true, country: null, jurisdiction: null },
        TAX_RATE_DE,
      ],
    });
    await checkout();
    expect(sessionsCreate.mock.calls[0][0].line_items[0].tax_rates).toEqual(["txr_de"]);
  });

  it("takes no rate of another country or without a country, and warns naming what it found", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    taxRatesList.mockResolvedValue({
      data: [
        { id: "txr_any", percentage: 19, inclusive: true, active: true, country: null, jurisdiction: "Deutschland" },
        { id: "txr_at", percentage: 19, inclusive: true, active: true, country: "AT", jurisdiction: "AT" },
      ],
    });
    expect(await checkout()).toMatchObject({ ok: true });
    expect(sessionsCreate.mock.calls[0][0].line_items).toEqual([{ price: "price_1", quantity: 1 }]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain("txr_any");
    expect(String(warn.mock.calls[0][0])).toContain("txr_at");
    warn.mockRestore();
  });

  it("caches the tax rate between checkouts", async () => {
    await checkout();
    await checkout();
    expect(taxRatesList).toHaveBeenCalledTimes(1);
    expect(sessionsCreate.mock.calls[1][0].line_items[0].tax_rates).toEqual(["txr_de"]);
  });

  it("without a matching tax rate: warns, checks out without tax_rates and looks again next time", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    taxRatesList.mockResolvedValue({ data: [{ ...TAX_RATE_DE, percentage: 7 }] });
    expect(await checkout()).toMatchObject({ ok: true });
    expect(sessionsCreate.mock.calls[0][0].line_items).toEqual([{ price: "price_1", quantity: 1 }]);
    expect(sessionsCreate.mock.calls[0][0].invoice_creation).toMatchObject({ enabled: true });
    expect(warn).toHaveBeenCalledTimes(1);
    await checkout();
    expect(taxRatesList).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it("a failing tax rate lookup does not stop the checkout", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    taxRatesList.mockRejectedValue(new Error("down"));
    expect(await checkout()).toEqual({ ok: true, data: { url: "https://checkout.stripe.com/c/cs_1" } });
    expect(sessionsCreate.mock.calls[0][0].line_items).toEqual([{ price: "price_1", quantity: 1 }]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("clears the tax rate cache when the session fails (an archived rate must not block checkouts)", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await checkout();
    expect(taxRatesList).toHaveBeenCalledTimes(1);
    sessionsCreate.mockRejectedValueOnce(new Error("tax rate is archived"));
    expect(await checkout()).toEqual(fail(503, "checkoutUnavailable"));
    taxRatesList.mockResolvedValue({ data: [{ ...TAX_RATE_DE, id: "txr_new" }] });
    expect(await checkout()).toMatchObject({ ok: true });
    expect(taxRatesList).toHaveBeenCalledTimes(2);
    expect(sessionsCreate.mock.calls[2][0].line_items[0].tax_rates).toEqual(["txr_new"]);
    error.mockRestore();
  });

  describe("without a tax rate in live mode", () => {
    const NOTICE =
      "Achtung: Kein Steuersatz „USt. 19 % inklusive, DE“ im Live-Modus gefunden - Rechnungen entstehen ohne Steuerzeile. Bitte im Stripe-Dashboard anlegen.";
    beforeEach(() => {
      taxRatesList.mockResolvedValue({ data: [] });
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      vi.spyOn(console, "error").mockImplementation(() => undefined);
    });
    afterEach(() => vi.restoreAllMocks());

    it("mails the owner once per process and still checks out", async () => {
      vi.mocked(stripeLivemode).mockReturnValue(true);
      try {
        expect(await checkout()).toMatchObject({ ok: true });
        expect(await checkout()).toMatchObject({ ok: true });
      } finally {
        vi.mocked(stripeLivemode).mockReturnValue(false);
      }
      expect(console.error).toHaveBeenCalledTimes(2);
      const notices = vi.mocked(sendEmail).mock.calls.filter(([mail]) => String(mail.text).includes(NOTICE));
      expect(notices).toHaveLength(1);
      expect(notices[0][0]).toMatchObject({ to: "info@gastzilla.de" });
    });

    it("does not mail in test mode", async () => {
      expect(await checkout()).toMatchObject({ ok: true });
      expect(sendEmail).not.toHaveBeenCalled();
    });

    it("never blocks the checkout when the mail fails", async () => {
      vi.mocked(sendEmail).mockRejectedValueOnce(new Error("smtp down"));
      vi.mocked(stripeLivemode).mockReturnValue(true);
      try {
        expect(await checkout()).toMatchObject({ ok: true });
      } finally {
        vi.mocked(stripeLivemode).mockReturnValue(false);
      }
    });
  });

  it("puts the seller's tax number (INVOICE_TAX_NUMBER) into the footer, as § 14 UStG requires", async () => {
    vi.stubEnv("INVOICE_TAX_NUMBER", " 216/5059/3315 ");
    await checkout();
    const params = sessionsCreate.mock.calls[0][0];
    expect(params.invoice_creation.invoice_data.footer).toBe(`${SELLER} · St.-Nr. 216/5059/3315`);
  });

  it("small business with tax number: number before the § 19 notice", async () => {
    vi.stubEnv("INVOICE_TAX_NUMBER", "216/5059/3315");
    LEGAL_INFO.smallBusiness = true;
    try {
      await checkout();
    } finally {
      LEGAL_INFO.smallBusiness = false;
    }
    const params = sessionsCreate.mock.calls[0][0];
    expect(params.invoice_creation.invoice_data.footer).toBe(
      `${SELLER} · St.-Nr. 216/5059/3315 · Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.`,
    );
  });

  it("small business: no tax rate, § 19 notice in the footer", async () => {
    LEGAL_INFO.smallBusiness = true;
    try {
      await checkout();
    } finally {
      LEGAL_INFO.smallBusiness = false;
    }
    expect(taxRatesList).not.toHaveBeenCalled();
    const params = sessionsCreate.mock.calls[0][0];
    expect(params.line_items).toEqual([{ price: "price_1", quantity: 1 }]);
    expect(params.invoice_creation.invoice_data.footer).toBe(
      `${SELLER} · Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.`,
    );
  });
});

// --- Fulfilment -------------------------------------------------------------

const PURCHASE_ID = "0b5c1f0e-6a43-4a35-9d3b-2f8f6f1d3c11";
const SESSION_ID = "cs_test_1";

function purchaseRow(overrides: Record<string, unknown> = {}) {
  return {
    id: PURCHASE_ID,
    userId: "user-1",
    product: "no_badge",
    eventId: EVENT_ID,
    theme: null,
    status: "pending",
    fulfillment: null,
    livemode: false,
    stripeSessionId: SESSION_ID,
    stripePaymentIntentId: null,
    amountCents: null,
    currency: null,
    returnPath: "/dashboard",
    locale: "de",
    consentWaiverAt: new Date("2026-12-08T09:59:00Z"),
    consentMinorAt: new Date("2026-12-08T09:59:00Z"),
    paidAt: null,
    confirmationSentAt: null,
    refundedAt: null,
    withdrawalRequestedAt: null,
    withdrawalReason: null,
    withNoBadge: false,
    createdAt: new Date("2026-12-08T09:59:00Z"),
    ...overrides,
  } as never;
}

const paidRow = (overrides: Record<string, unknown> = {}) =>
  purchaseRow({
    status: "paid",
    fulfillment: "unlocked",
    stripePaymentIntentId: "pi_1",
    amountCents: 99,
    currency: "eur",
    paidAt: new Date("2026-12-08T10:00:00Z"),
    ...overrides,
  });

// What refundPurchase returns: the refunded purchase plus the events it took back.
const refundedRow = (deletedEvents: { id: string; ownerId: string }[]) =>
  ({ ...(paidRow({ status: "refunded" }) as object), deletedEvents }) as never;

function stripeSession(overrides: Record<string, unknown> = {}) {
  return {
    id: SESSION_ID,
    payment_status: "paid",
    metadata: { purchase_id: PURCHASE_ID },
    payment_intent: "pi_1",
    amount_total: 99,
    currency: "eur",
    ...overrides,
  };
}

function event(type: string, object: Record<string, unknown>) {
  return { type, data: { object } } as never;
}

describe("fulfillCheckout", () => {
  beforeEach(() => {
    sessionsRetrieve.mockResolvedValue(stripeSession());
    vi.mocked(repo.getPurchase).mockResolvedValue(purchaseRow());
    vi.mocked(repo.fulfillPurchase).mockResolvedValue({ fulfilled: true, purchase: paidRow() });
  });

  afterEach(() => {
    vi.mocked(repo.fulfillPurchase).mockReset();
    vi.mocked(repo.getPurchase).mockReset();
    sessionsRetrieve.mockReset();
    vi.mocked(getEventLifecycle).mockResolvedValue({ stichtag: "2027-01-01", stage: "active", deletionDate: "2027-02-01" });
  });

  it("does nothing for an unpaid session", async () => {
    sessionsRetrieve.mockResolvedValue(stripeSession({ payment_status: "unpaid" }));
    await fulfillCheckout(SESSION_ID);
    expect(sessionsRetrieve).toHaveBeenCalledWith(SESSION_ID);
    expect(repo.fulfillPurchase).not.toHaveBeenCalled();
  });

  it("ignores a session without our purchase id", async () => {
    sessionsRetrieve.mockResolvedValue(stripeSession({ metadata: {} }));
    await fulfillCheckout(SESSION_ID);
    expect(repo.fulfillPurchase).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("ignores a purchase id that does not exist", async () => {
    vi.mocked(repo.getPurchase).mockResolvedValue(undefined);
    await fulfillCheckout(SESSION_ID);
    expect(repo.fulfillPurchase).not.toHaveBeenCalled();
  });

  it("fulfils with the payment of the session and sends the confirmation once", async () => {
    await fulfillCheckout(SESSION_ID);
    expect(repo.fulfillPurchase).toHaveBeenCalledWith(
      PURCHASE_ID,
      { paymentIntentId: "pi_1", amountCents: 99, currency: "eur" },
      false,
    );
    expect(sendEmail).toHaveBeenCalledTimes(1);
    const mail = vi.mocked(sendEmail).mock.calls[0][0];
    expect(mail.to).toBe("anna@example.com");
    expect(mail.subject).toContain("0B5C1F0E");
    expect(mail.text).toContain("Sommerfest");
    expect(mail.text).toContain("€0.99");
    expect(mail.attachments).toEqual([{ filename: "AGB.html", content: "<p>AGB</p>", contentType: "text/html" }]);
    expect(repo.markConfirmationSent).toHaveBeenCalledWith(PURCHASE_ID);
  });

  it("reads a payment intent object", async () => {
    sessionsRetrieve.mockResolvedValue(stripeSession({ payment_intent: { id: "pi_obj" } }));
    await fulfillCheckout(SESSION_ID);
    expect(vi.mocked(repo.fulfillPurchase).mock.calls[0][1]).toMatchObject({ paymentIntentId: "pi_obj" });
  });

  it("passes eventOver when the event is no longer active", async () => {
    vi.mocked(getEventLifecycle).mockResolvedValue({ stichtag: "2026-01-01", stage: "over", deletionDate: "2026-02-01" } as never);
    await fulfillCheckout(SESSION_ID);
    expect(getEventLifecycle).toHaveBeenCalledWith(EVENT_ID);
    expect(vi.mocked(repo.fulfillPurchase).mock.calls[0][2]).toBe(true);
  });

  it("does not look up an event for a purchase without one", async () => {
    vi.mocked(repo.getPurchase).mockResolvedValue(purchaseRow({ product: "paid_event", eventId: null }));
    await fulfillCheckout(SESSION_ID);
    expect(getEventLifecycle).not.toHaveBeenCalled();
    expect(vi.mocked(repo.fulfillPurchase).mock.calls[0][2]).toBe(false);
  });

  it("sends no mail when the purchase was already handled", async () => {
    vi.mocked(repo.fulfillPurchase).mockResolvedValue({ fulfilled: false, purchase: paidRow() });
    await fulfillCheckout(SESSION_ID);
    expect(sendEmail).not.toHaveBeenCalled();
    expect(repo.markConfirmationSent).not.toHaveBeenCalled();
  });

  it("logs a paid purchase whose session had expired", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(repo.fulfillPurchase).mockResolvedValue({ fulfilled: false, purchase: purchaseRow({ status: "expired" }) });
    await fulfillCheckout(SESSION_ID);
    expect(error).toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("also mails the owner when the purchase had no effect", async () => {
    vi.stubEnv("ADMIN_EMAIL", "owner@example.com");
    vi.mocked(repo.fulfillPurchase).mockResolvedValue({ fulfilled: true, purchase: paidRow({ fulfillment: "no_effect" }) });
    await fulfillCheckout(SESSION_ID);
    expect(sendEmail).toHaveBeenCalledTimes(2);
    const admin = vi.mocked(sendEmail).mock.calls.find(([mail]) => mail.to === "owner@example.com")?.[0];
    expect(admin?.text).toContain("bitte DIESEN Kauf im Stripe-Dashboard erstatten");
    expect(admin?.text).toContain("pi_1");
    expect(repo.markConfirmationSent).toHaveBeenCalledWith(PURCHASE_ID);
  });

  it("sends the owner mail to info@gastzilla.de by default", async () => {
    vi.stubEnv("ADMIN_EMAIL", "");
    vi.mocked(repo.fulfillPurchase).mockResolvedValue({ fulfilled: true, purchase: paidRow({ fulfillment: "no_effect" }) });
    await fulfillCheckout(SESSION_ID);
    expect(vi.mocked(sendEmail).mock.calls.map(([mail]) => mail.to)).toContain("info@gastzilla.de");
  });

  it("mails the owner when the amount differs from the shop price", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubEnv("ADMIN_EMAIL", "owner@example.com");
    sessionsRetrieve.mockResolvedValue(stripeSession({ amount_total: 150 }));
    await fulfillCheckout(SESSION_ID);
    expect(error).toHaveBeenCalled();
    const admin = vi.mocked(sendEmail).mock.calls.find(([mail]) => mail.to === "owner@example.com")?.[0];
    expect(admin?.subject).toContain("Shop-Preis");
    expect(admin?.text).toContain("Betrag: 1,50 €");
    expect(admin?.text).toContain("Shop-Preis: 0,99 €");
    expect(repo.markConfirmationSent).toHaveBeenCalledWith(PURCHASE_ID);
    error.mockRestore();
  });

  it("mails the owner when the currency is not euro", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubEnv("ADMIN_EMAIL", "owner@example.com");
    sessionsRetrieve.mockResolvedValue(stripeSession({ currency: "usd" }));
    await fulfillCheckout(SESSION_ID);
    expect(error).toHaveBeenCalled();
    const admin = vi.mocked(sendEmail).mock.calls.find(([mail]) => mail.to === "owner@example.com")?.[0];
    expect(admin?.text).toContain("Währung: USD");
    error.mockRestore();
  });

  it("checks an upgrade against the paid-event price", async () => {
    vi.mocked(repo.fulfillPurchase).mockResolvedValue({
      fulfilled: true,
      purchase: paidRow({ product: "event_upgrade", amountCents: 299 }),
    });
    sessionsRetrieve.mockResolvedValue(stripeSession({ amount_total: 299 }));
    await fulfillCheckout(SESSION_ID);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("does not check the amount of a purchase that was already handled", async () => {
    vi.mocked(repo.fulfillPurchase).mockResolvedValue({ fulfilled: false, purchase: paidRow() });
    sessionsRetrieve.mockResolvedValue(stripeSession({ amount_total: 150 }));
    await fulfillCheckout(SESSION_ID);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("does not throw when the mail fails, and leaves it to the cron", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(sendEmail).mockRejectedValueOnce(new Error("smtp down"));
    await expect(fulfillCheckout(SESSION_ID)).resolves.toBeUndefined();
    expect(repo.markConfirmationSent).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("lets Stripe and database errors through", async () => {
    sessionsRetrieve.mockRejectedValue(new Error("stripe down"));
    await expect(fulfillCheckout(SESSION_ID)).rejects.toThrow("stripe down");
    sessionsRetrieve.mockResolvedValue(stripeSession());
    vi.mocked(repo.fulfillPurchase).mockRejectedValue(new Error("db down"));
    await expect(fulfillCheckout(SESSION_ID)).rejects.toThrow("db down");
  });
});

describe("fulfillCheckout - paid event", () => {
  const paidEvent = (overrides: Record<string, unknown> = {}) =>
    paidRow({ product: "paid_event", eventId: null, amountCents: 299, ...overrides });

  beforeEach(() => {
    sessionsRetrieve.mockResolvedValue(stripeSession({ amount_total: 299 }));
    vi.mocked(repo.getPurchase).mockResolvedValue(purchaseRow({ product: "paid_event", eventId: null }));
    vi.mocked(repo.fulfillPurchase).mockResolvedValue({ fulfilled: true, purchase: paidEvent({ theme: THEME }) });
  });

  afterEach(() => {
    vi.mocked(repo.fulfillPurchase).mockReset();
    vi.mocked(repo.getPurchase).mockReset();
    vi.mocked(createEventForOwner).mockResolvedValue({ ok: true, data: { slug: "mein-event-ab12" } });
    sessionsRetrieve.mockReset();
  });

  it("creates exactly one paid event with the design wish, no date and the title of the purchase language", async () => {
    await fulfillCheckout(SESSION_ID);
    expect(createEventForOwner).toHaveBeenCalledTimes(1);
    expect(createEventForOwner).toHaveBeenCalledWith(
      "user-1",
      {
        theme: THEME,
        title: "Mein Event",
        paid: true,
        language: "de",
        date: { mode: "unknown" },
      },
      // Exactly the credit this payment bought, never an older one.
      { creditPurchaseId: PURCHASE_ID },
    );
  });

  it.each([
    ["en", "My event"],
    ["ru", "Моё мероприятие"],
  ])("uses the %s title and language", async (locale, title) => {
    vi.mocked(repo.fulfillPurchase).mockResolvedValue({ fulfilled: true, purchase: paidEvent({ locale }) });
    await fulfillCheckout(SESSION_ID);
    expect(createEventForOwner).toHaveBeenCalledWith("user-1", expect.objectContaining({ title, language: locale }), { creditPurchaseId: PURCHASE_ID });
  });

  it.each([null, "gold"])("falls back to the white design for the wish %j", async (theme) => {
    vi.mocked(repo.fulfillPurchase).mockResolvedValue({ fulfilled: true, purchase: paidEvent({ theme }) });
    await fulfillCheckout(SESSION_ID);
    expect(createEventForOwner).toHaveBeenCalledWith("user-1", expect.objectContaining({ theme: "weiss" }), { creditPurchaseId: PURCHASE_ID });
  });

  it("creates the event before the confirmation, which names and links it", async () => {
    const order: string[] = [];
    vi.mocked(createEventForOwner).mockImplementationOnce(async () => {
      order.push("event");
      return { ok: true, data: { slug: "mein-event-ab12" } };
    });
    vi.mocked(sendEmail).mockImplementationOnce(async () => {
      order.push("mail");
    });
    await fulfillCheckout(SESSION_ID);
    expect(order).toEqual(["event", "mail"]);
    const mail = vi.mocked(sendEmail).mock.calls[0][0];
    expect(mail.text).toContain("Mein Event");
    expect(mail.text).toContain("/event/mein-event-ab12");
    expect(mail.html).toContain("/event/mein-event-ab12");
    expect(mail.text).not.toContain(themeLabelOf(THEME));
    expect(repo.markConfirmationSent).toHaveBeenCalledWith(PURCHASE_ID);
  });

  it("creates no event when the purchase was already handled", async () => {
    vi.mocked(repo.fulfillPurchase).mockResolvedValue({ fulfilled: false, purchase: paidEvent() });
    await fulfillCheckout(SESSION_ID);
    expect(createEventForOwner).not.toHaveBeenCalled();
  });

  it("creates no event when the purchase had no effect", async () => {
    vi.mocked(repo.fulfillPurchase).mockResolvedValue({ fulfilled: true, purchase: paidEvent({ fulfillment: "no_effect" }) });
    await fulfillCheckout(SESSION_ID);
    expect(createEventForOwner).not.toHaveBeenCalled();
  });

  it("does not throw when creating the event fails, logs it and still confirms without a link", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(createEventForOwner).mockRejectedValueOnce(new Error("db down"));
    await expect(fulfillCheckout(SESSION_ID)).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
    const mail = vi.mocked(sendEmail).mock.calls[0][0];
    expect(mail.text).not.toContain("/event/");
    expect(repo.markConfirmationSent).toHaveBeenCalledWith(PURCHASE_ID);
    error.mockRestore();
  });

  it("logs it when the event could not be created (e.g. no quota) and goes on", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(createEventForOwner).mockResolvedValueOnce({ ok: false, status: 403, error: err("noQuota") });
    await expect(fulfillCheckout(SESSION_ID)).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
    expect(vi.mocked(sendEmail).mock.calls[0][0].text).not.toContain("/event/");
    error.mockRestore();
  });
});

describe("sendOrderConfirmation", () => {
  it("is false without a buyer account or e-mail", async () => {
    expect(await sendOrderConfirmation(paidRow({ userId: null }))).toBe(false);
    vi.mocked(getUserContact).mockResolvedValueOnce(null);
    expect(await sendOrderConfirmation(paidRow())).toBe(false);
    vi.mocked(getUserContact).mockResolvedValueOnce({ name: null, email: null, locale: "de", feedbackMails: true } as never);
    expect(await sendOrderConfirmation(paidRow())).toBe(false);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("names the design of a theme purchase in the account language", async () => {
    const { PREMIUM_THEMES: themes, themeLabel } = await import("@/lib/theme-presets");
    expect(await sendOrderConfirmation(paidRow({ product: "theme", eventId: null, theme: themes[0] }))).toBe(true);
    expect(vi.mocked(sendEmail).mock.calls[0][0].text).toContain(themeLabel(themes[0], "en"));
  });

  it("names and links the event a paid-event purchase created (cron resend), not its design", async () => {
    vi.mocked(repo.getEventCreatedByPurchase).mockResolvedValueOnce({ slug: "my-event-cd34", title: "My event" });
    const purchase = paidRow({ product: "paid_event", eventId: null, theme: THEME });
    expect(await sendOrderConfirmation(purchase)).toBe(true);
    expect(repo.getEventCreatedByPurchase).toHaveBeenCalledWith(PURCHASE_ID);
    const mail = vi.mocked(sendEmail).mock.calls[0][0];
    expect(mail.text).toContain("My event");
    expect(mail.text).toContain("/event/my-event-cd34");
    expect(mail.text).not.toContain(themeLabelOf(THEME));
  });

  it("names nothing for a paid-event purchase without an event", async () => {
    expect(await sendOrderConfirmation(paidRow({ product: "paid_event", eventId: null, theme: THEME }))).toBe(true);
    const mail = vi.mocked(sendEmail).mock.calls[0][0];
    expect(mail.text).not.toContain("/event/");
    expect(mail.text).not.toContain(themeLabelOf(THEME));
  });
});

describe("sendMissingConfirmations", () => {
  const NOW = new Date("2026-12-08T04:00:00Z");

  it("asks for purchases paid more than an hour ago", async () => {
    await sendMissingConfirmations(NOW);
    expect(repo.getPaidWithoutConfirmation).toHaveBeenCalledWith(new Date("2026-12-08T03:00:00Z"));
  });

  it("mails and marks every purchase and returns the count", async () => {
    vi.mocked(repo.getPaidWithoutConfirmation).mockResolvedValue([paidRow({ id: "p1" }), paidRow({ id: "p2" })]);
    expect(await sendMissingConfirmations(NOW)).toBe(2);
    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(repo.markConfirmationSent).toHaveBeenCalledWith("p1");
    expect(repo.markConfirmationSent).toHaveBeenCalledWith("p2");
  });

  it("marks a purchase without anybody to mail, but does not count it", async () => {
    vi.mocked(repo.getPaidWithoutConfirmation).mockResolvedValue([paidRow({ id: "p1", userId: null })]);
    expect(await sendMissingConfirmations(NOW)).toBe(0);
    expect(sendEmail).not.toHaveBeenCalled();
    expect(repo.markConfirmationSent).toHaveBeenCalledWith("p1");
  });

  it("goes on after an error and leaves that purchase unmarked", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(repo.getPaidWithoutConfirmation).mockResolvedValue([paidRow({ id: "p1" }), paidRow({ id: "p2" })]);
    vi.mocked(sendEmail).mockRejectedValueOnce(new Error("smtp down"));
    expect(await sendMissingConfirmations(NOW)).toBe(1);
    expect(repo.markConfirmationSent).toHaveBeenCalledTimes(1);
    expect(repo.markConfirmationSent).toHaveBeenCalledWith("p2");
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});

describe("sendNoEffectReminder", () => {
  afterEach(() => vi.mocked(repo.getPaidWithoutEffect).mockReset().mockResolvedValue([]));

  it("sends nothing while no purchase is waiting for a refund", async () => {
    expect(await sendNoEffectReminder()).toBe(0);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("asks only for live-mode purchases, also with a test key", async () => {
    await sendNoEffectReminder();
    expect(repo.getPaidWithoutEffect).toHaveBeenCalledWith(true);
  });

  it("sends one digest to the owner with every purchase", async () => {
    vi.stubEnv("ADMIN_EMAIL", "");
    vi.mocked(repo.getPaidWithoutEffect).mockResolvedValue([
      paidRow({ id: "p1", fulfillment: "no_effect", stripePaymentIntentId: "pi_a" }),
      paidRow({ id: "p2", fulfillment: "no_effect", stripePaymentIntentId: "pi_b" }),
    ]);
    expect(await sendNoEffectReminder()).toBe(2);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    const mail = vi.mocked(sendEmail).mock.calls[0][0];
    expect(mail.to).toBe("info@gastzilla.de");
    expect(mail.text).toContain("bitte im Stripe-Dashboard erstatten");
    for (const part of ["Kauf-ID: p1", "Kauf-ID: p2", "pi_a", "pi_b", "0,99 €", "08.12.2026"]) {
      expect(mail.text).toContain(part);
    }
  });

  it("lets a mail error through (the cron logs it)", async () => {
    vi.mocked(repo.getPaidWithoutEffect).mockResolvedValue([paidRow({ fulfillment: "no_effect" })]);
    vi.mocked(sendEmail).mockRejectedValueOnce(new Error("smtp down"));
    await expect(sendNoEffectReminder()).rejects.toThrow("smtp down");
  });
});

describe("handleStripeEvent", () => {
  beforeEach(() => {
    sessionsRetrieve.mockResolvedValue(stripeSession({ payment_status: "unpaid" }));
    vi.mocked(repo.getPurchase).mockResolvedValue(purchaseRow());
  });

  it.each(["checkout.session.completed", "checkout.session.async_payment_succeeded"])("%s fulfils", async (type) => {
    await handleStripeEvent(event(type, { id: SESSION_ID }));
    expect(sessionsRetrieve).toHaveBeenCalledWith(SESSION_ID);
  });

  it.each(["checkout.session.expired", "checkout.session.async_payment_failed"])("%s expires the purchase", async (type) => {
    await handleStripeEvent(event(type, { id: SESSION_ID }));
    expect(repo.markPurchaseExpired).toHaveBeenCalledWith(SESSION_ID);
    expect(sessionsRetrieve).not.toHaveBeenCalled();
  });

  it("refunds on a full refund", async () => {
    vi.mocked(repo.refundPurchase).mockResolvedValue(refundedRow([]));
    await handleStripeEvent(event("charge.refunded", { payment_intent: "pi_1", amount: 99, amount_refunded: 99 }));
    expect(repo.refundPurchase).toHaveBeenCalledWith("pi_1");
  });

  it("destroys the logo image of every event the refund deleted", async () => {
    vi.mocked(destroyLogo).mockClear();
    vi.mocked(repo.refundPurchase).mockResolvedValue(
      refundedRow([
        { id: "e1", ownerId: "u1" },
        { id: "e2", ownerId: "u1" },
      ]),
    );
    await handleStripeEvent(event("charge.refunded", { payment_intent: "pi_1", amount: 99, amount_refunded: 99 }));
    expect(destroyLogo).toHaveBeenCalledTimes(2);
    expect(destroyLogo).toHaveBeenCalledWith("u1", "e1");
    expect(destroyLogo).toHaveBeenCalledWith("u1", "e2");
  });

  it("still finishes the refund when destroying an image rejects", async () => {
    vi.mocked(destroyLogo).mockRejectedValueOnce(new Error("cloudinary"));
    vi.mocked(repo.refundPurchase).mockResolvedValue(refundedRow([{ id: "e1", ownerId: "u1" }]));
    await expect(
      handleStripeEvent(event("charge.refunded", { payment_intent: "pi_1", amount: 99, amount_refunded: 99 })),
    ).resolves.toBeUndefined();
  });

  it("reads a payment intent object on a refund", async () => {
    vi.mocked(repo.refundPurchase).mockResolvedValue(refundedRow([]));
    await handleStripeEvent(event("charge.refunded", { payment_intent: { id: "pi_2" }, amount: 99, amount_refunded: 99 }));
    expect(repo.refundPurchase).toHaveBeenCalledWith("pi_2");
  });

  it("only logs a partial refund", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await handleStripeEvent(event("charge.refunded", { payment_intent: "pi_1", amount: 299, amount_refunded: 100 }));
    expect(repo.refundPurchase).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("warns about a refund of an unknown payment", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.mocked(repo.refundPurchase).mockResolvedValue(undefined);
    await handleStripeEvent(event("charge.refunded", { payment_intent: "pi_x", amount: 99, amount_refunded: 99 }));
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("ignores other events", async () => {
    await handleStripeEvent(event("customer.created", { id: "cus_1" }));
    expect(sessionsRetrieve).not.toHaveBeenCalled();
    expect(repo.markPurchaseExpired).not.toHaveBeenCalled();
    expect(repo.refundPurchase).not.toHaveBeenCalled();
  });
});

describe("completeCheckoutReturn", () => {
  afterEach(() => {
    vi.mocked(repo.getEventCreatedByPurchase).mockReset();
    vi.mocked(repo.getPurchaseBySession).mockReset();
    vi.mocked(repo.getPurchase).mockReset();
    vi.mocked(repo.fulfillPurchase).mockReset();
    sessionsRetrieve.mockReset();
  });

  it("is null without a value or for a value that is no session id", async () => {
    expect(await completeCheckoutReturn(undefined, "user-1")).toBeNull();
    expect(await completeCheckoutReturn("irgendwas", "user-1")).toBeNull();
    expect(repo.getPurchaseBySession).not.toHaveBeenCalled();
  });

  it("reports a cancelled checkout", async () => {
    expect(await completeCheckoutReturn("abgebrochen", "user-1")).toEqual({ status: "cancelled" });
  });

  it("is null for another user's session and does not fulfil", async () => {
    vi.mocked(repo.getPurchaseBySession).mockResolvedValue(purchaseRow({ userId: "other" }));
    expect(await completeCheckoutReturn(SESSION_ID, "user-1")).toBeNull();
    expect(await completeCheckoutReturn(SESSION_ID, null)).toBeNull();
    expect(sessionsRetrieve).not.toHaveBeenCalled();
  });

  it("is null for an unknown session", async () => {
    vi.mocked(repo.getPurchaseBySession).mockResolvedValue(undefined);
    expect(await completeCheckoutReturn(SESSION_ID, "user-1")).toBeNull();
  });

  it("fulfils the buyer's own paid session", async () => {
    vi.mocked(repo.getPurchaseBySession).mockResolvedValue(purchaseRow());
    vi.mocked(repo.getPurchase).mockResolvedValueOnce(purchaseRow()).mockResolvedValueOnce(paidRow());
    sessionsRetrieve.mockResolvedValue(stripeSession());
    vi.mocked(repo.fulfillPurchase).mockResolvedValue({ fulfilled: true, purchase: paidRow() });
    expect(await completeCheckoutReturn(SESSION_ID, "user-1")).toEqual({
      status: "paid",
      product: "no_badge",
      fulfillment: "unlocked",
    });
    expect(repo.fulfillPurchase).toHaveBeenCalledTimes(1);
  });

  it("does not ask Stripe again for an already paid purchase", async () => {
    vi.mocked(repo.getPurchaseBySession).mockResolvedValue(paidRow());
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow());
    expect(await completeCheckoutReturn(SESSION_ID, "user-1")).toEqual({
      status: "paid",
      product: "no_badge",
      fulfillment: "unlocked",
    });
    expect(sessionsRetrieve).not.toHaveBeenCalled();
  });

  it.each(["credit", "no_effect"])("reports a paid purchase that became %s", async (fulfillment) => {
    vi.mocked(repo.getPurchaseBySession).mockResolvedValue(paidRow({ product: "event_upgrade", fulfillment }));
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow({ product: "event_upgrade", fulfillment }));
    expect(await completeCheckoutReturn(SESSION_ID, "user-1")).toEqual({
      status: "paid",
      product: "event_upgrade",
      fulfillment,
    });
  });

  it("is pending while the payment is not through", async () => {
    vi.mocked(repo.getPurchaseBySession).mockResolvedValue(purchaseRow());
    vi.mocked(repo.getPurchase).mockResolvedValue(purchaseRow());
    sessionsRetrieve.mockResolvedValue(stripeSession({ payment_status: "unpaid" }));
    expect(await completeCheckoutReturn(SESSION_ID, "user-1")).toEqual({ status: "pending" });
    expect(repo.fulfillPurchase).not.toHaveBeenCalled();
  });

  it("is pending when Stripe fails, without throwing", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(repo.getPurchaseBySession).mockResolvedValue(purchaseRow());
    vi.mocked(repo.getPurchase).mockResolvedValue(purchaseRow());
    sessionsRetrieve.mockRejectedValue(new Error("stripe down"));
    expect(await completeCheckoutReturn(SESSION_ID, "user-1")).toEqual({ status: "pending" });
    error.mockRestore();
  });

  it("returns the slug of the event a paid-event purchase created", async () => {
    vi.mocked(repo.getPurchaseBySession).mockResolvedValue(paidRow({ product: "paid_event", eventId: null }));
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow({ product: "paid_event", eventId: null }));
    vi.mocked(repo.getEventCreatedByPurchase).mockResolvedValueOnce({ slug: "mein-event-ab12", title: "Mein Event" });
    expect(await completeCheckoutReturn(SESSION_ID, "user-1")).toEqual({
      status: "paid",
      product: "paid_event",
      fulfillment: "unlocked",
      eventSlug: "mein-event-ab12",
    });
    expect(repo.getEventCreatedByPurchase).toHaveBeenCalledWith(PURCHASE_ID);
  });

  it("has no slug when the purchase created no event", async () => {
    vi.mocked(repo.getPurchaseBySession).mockResolvedValue(paidRow({ product: "paid_event", eventId: null }));
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow({ product: "paid_event", eventId: null }));
    expect(await completeCheckoutReturn(SESSION_ID, "user-1")).toEqual({
      status: "paid",
      product: "paid_event",
      fulfillment: "unlocked",
    });
  });

  it("waits for the event the webhook is still creating", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    try {
      const paid = paidRow({ product: "paid_event", eventId: null, paidAt: new Date() });
      vi.mocked(repo.getPurchaseBySession).mockResolvedValue(paid);
      vi.mocked(repo.getPurchase).mockResolvedValue(paid);
      vi.mocked(repo.getEventCreatedByPurchase)
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce({ slug: "mein-event-ab12", title: "Mein Event" });
      const result = completeCheckoutReturn(SESSION_ID, "user-1");
      await vi.advanceTimersByTimeAsync(3000);
      expect(await result).toMatchObject({ product: "paid_event", eventSlug: "mein-event-ab12" });
      expect(repo.getEventCreatedByPurchase).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it("gives up waiting after about three seconds", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    try {
      const paid = paidRow({ product: "paid_event", eventId: null, paidAt: new Date() });
      vi.mocked(repo.getPurchaseBySession).mockResolvedValue(paid);
      vi.mocked(repo.getPurchase).mockResolvedValue(paid);
      let settled = false;
      const result = completeCheckoutReturn(SESSION_ID, "user-1").then((value) => {
        settled = true;
        return value;
      });
      await vi.advanceTimersByTimeAsync(2000);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1500);
      expect(settled).toBe(true);
      expect(await result).toEqual({ status: "paid", product: "paid_event", fulfillment: "unlocked" });
      const tries = vi.mocked(repo.getEventCreatedByPurchase).mock.calls.length;
      expect(tries).toBeGreaterThan(2);
      expect(tries).toBeLessThanOrEqual(8);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not wait for an event of an older payment", async () => {
    const paid = paidRow({ product: "paid_event", eventId: null, paidAt: new Date(Date.now() - 60_000) });
    vi.mocked(repo.getPurchaseBySession).mockResolvedValue(paid);
    vi.mocked(repo.getPurchase).mockResolvedValue(paid);
    expect(await completeCheckoutReturn(SESSION_ID, "user-1")).toEqual({
      status: "paid",
      product: "paid_event",
      fulfillment: "unlocked",
    });
    expect(repo.getEventCreatedByPurchase).toHaveBeenCalledTimes(1);
  });

  it("does not wait when this return fulfilled the purchase itself", async () => {
    const pending = purchaseRow({ product: "paid_event", eventId: null });
    vi.mocked(repo.getPurchaseBySession).mockResolvedValue(pending);
    vi.mocked(repo.getPurchase)
      .mockResolvedValueOnce(pending)
      .mockResolvedValue(paidRow({ product: "paid_event", eventId: null, paidAt: new Date() }));
    sessionsRetrieve.mockResolvedValue(stripeSession({ amount_total: 299 }));
    vi.mocked(repo.fulfillPurchase).mockResolvedValue({
      fulfilled: true,
      purchase: paidRow({ product: "paid_event", eventId: null, paidAt: new Date() }),
    });
    // E.g. an older credit was used: the purchase's own credit stays unused.
    vi.mocked(createEventForOwner).mockResolvedValueOnce({ ok: true, data: { slug: "mein-event-ab12" } });
    expect(await completeCheckoutReturn(SESSION_ID, "user-1")).toEqual({
      status: "paid",
      product: "paid_event",
      fulfillment: "unlocked",
    });
    expect(repo.getEventCreatedByPurchase).toHaveBeenCalledTimes(1);
  });

  it("is cancelled for an expired purchase", async () => {
    vi.mocked(repo.getPurchaseBySession).mockResolvedValue(purchaseRow({ status: "expired" }));
    vi.mocked(repo.getPurchase).mockResolvedValue(purchaseRow({ status: "expired" }));
    expect(await completeCheckoutReturn(SESSION_ID, "user-1")).toEqual({ status: "cancelled" });
  });
});

describe("listMyPurchases", () => {
  const NOW = new Date("2026-12-10T10:00:00Z");
  afterEach(() => vi.mocked(repo.listPurchases).mockReset());

  it("maps rows and asks for the current mode", async () => {
    vi.mocked(repo.listPurchases).mockResolvedValue([
      { ...(paidRow({ product: "theme", theme: THEME, eventId: null }) as object), eventTitle: null },
    ] as never);
    expect(await listMyPurchases("user-1", NOW)).toEqual([
      {
        id: PURCHASE_ID,
        product: "theme",
        eventTitle: null,
        theme: THEME,
        amountCents: 99,
        status: "paid",
        paidAt: "2026-12-08T10:00:00.000Z",
        withdrawalRequestedAt: null,
        withdrawalReason: null,
        withNoBadge: false,
        canWithdraw: true,
      },
    ]);
    expect(repo.listPurchases).toHaveBeenCalledWith("user-1", false);
  });

  it("shows no design for a paid event (the design wish is not what was bought)", async () => {
    vi.mocked(repo.listPurchases).mockResolvedValue([
      { ...(paidRow({ product: "paid_event", theme: THEME, eventId: null }) as object), eventTitle: null },
    ] as never);
    const [item] = await listMyPurchases("user-1", NOW);
    expect(item.theme).toBeNull();
  });

  it("drops an unknown theme", async () => {
    vi.mocked(repo.listPurchases).mockResolvedValue([{ ...(paidRow({ product: "theme", theme: "nope" }) as object), eventTitle: "Fest" }] as never);
    const [item] = await listMyPurchases("user-1", NOW);
    expect(item.theme).toBeNull();
    expect(item.eventTitle).toBe("Fest");
  });

  it("cannot withdraw after 14 days, after a withdrawal or when refunded", async () => {
    vi.mocked(repo.listPurchases).mockResolvedValue([
      { ...(paidRow() as object), eventTitle: null },
      { ...(paidRow() as object), eventTitle: null },
      { ...(paidRow({ withdrawalRequestedAt: new Date("2026-12-09T10:00:00Z") }) as object), eventTitle: null },
      { ...(paidRow({ status: "refunded", refundedAt: new Date("2026-12-09T10:00:00Z") }) as object), eventTitle: null },
    ] as never);
    const late = await listMyPurchases("user-1", new Date("2026-12-23T10:00:01Z"));
    expect(late.map((item) => item.canWithdraw)).toEqual([false, false, false, false]);
    const early = await listMyPurchases("user-1", NOW);
    expect(early.map((item) => item.canWithdraw)).toEqual([true, true, false, false]);
    expect(early[2].withdrawalRequestedAt).toBe("2026-12-09T10:00:00.000Z");
  });
});

describe("withdrawPurchase", () => {
  const NOW = new Date("2026-12-10T10:00:00Z");
  const withdrawn = () => paidRow({ withdrawalRequestedAt: NOW });
  afterEach(() => {
    vi.mocked(repo.getPurchase).mockReset();
    vi.mocked(repo.requestWithdrawal).mockReset();
  });

  it("404 for a non-uuid, an unknown and another user's purchase", async () => {
    expect(await withdrawPurchase("user-1", "x", NOW)).toEqual(fail(404, "invalidRequest"));
    vi.mocked(repo.getPurchase).mockResolvedValue(undefined);
    expect(await withdrawPurchase("user-1", PURCHASE_ID, NOW)).toEqual(fail(404, "invalidRequest"));
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow({ userId: "other" }));
    expect(await withdrawPurchase("user-1", PURCHASE_ID, NOW)).toEqual(fail(404, "invalidRequest"));
    expect(repo.requestWithdrawal).not.toHaveBeenCalled();
  });

  it.each([
    ["refunded", { status: "refunded" }, NOW],
    ["pending", { status: "pending", paidAt: null }, NOW],
    ["expired window", {}, new Date("2026-12-23T10:00:01Z")],
    ["already withdrawn", { withdrawalRequestedAt: new Date("2026-12-09T10:00:00Z") }, NOW],
  ])("409 for %s", async (_name, overrides, now) => {
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow(overrides));
    expect(await withdrawPurchase("user-1", PURCHASE_ID, now)).toEqual(fail(409, "withdrawalNotPossible"));
    expect(repo.requestWithdrawal).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("409 when the request is lost to a parallel one", async () => {
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow());
    vi.mocked(repo.requestWithdrawal).mockResolvedValue(undefined);
    expect(await withdrawPurchase("user-1", PURCHASE_ID, NOW)).toEqual(fail(409, "withdrawalNotPossible"));
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("stores the withdrawal, mails the buyer and the owner and returns the item", async () => {
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow());
    vi.mocked(repo.requestWithdrawal).mockResolvedValue(withdrawn());
    const result = await withdrawPurchase("user-1", PURCHASE_ID, NOW);
    expect(result).toMatchObject({
      ok: true,
      data: { id: PURCHASE_ID, withdrawalRequestedAt: NOW.toISOString(), canWithdraw: false, status: "paid" },
    });
    expect(repo.requestWithdrawal).toHaveBeenCalledWith(PURCHASE_ID, "user-1", null);
    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({ to: "anna@example.com" }));
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "info@gastzilla.de", subject: expect.stringContaining("Widerruf") }),
    );
  });

  describe("owner mail when nothing was delivered", () => {
    const NOT_DELIVERED = "⚠️ Leistung nicht erbracht - bitte erstatten";
    const ownerText = () =>
      String(vi.mocked(sendEmail).mock.calls.find(([mail]) => mail.to === "info@gastzilla.de")?.[0].text);
    const withdraw = async (overrides: Record<string, unknown>, reason?: "not_working") => {
      vi.mocked(repo.getPurchase).mockResolvedValue(paidRow());
      vi.mocked(repo.requestWithdrawal).mockResolvedValue(
        paidRow({ withdrawalRequestedAt: NOW, withdrawalReason: reason ?? null, ...overrides }),
      );
      expect(await withdrawPurchase("user-1", PURCHASE_ID, NOW, reason)).toMatchObject({ ok: true });
    };

    it("for a purchase without effect", async () => {
      await withdraw({ fulfillment: "no_effect" });
      expect(ownerText().split("\n")[0]).toBe(NOT_DELIVERED);
      expect(ownerText()).not.toContain("Widerrufsrecht in der Regel erloschen");
    });

    it("for a paid event without a created event, with the chosen reason below", async () => {
      vi.mocked(repo.isPurchaseCreditConsumed).mockResolvedValue(false);
      await withdraw({ product: "paid_event", fulfillment: "credit" }, "not_working");
      const lines = ownerText().split("\n");
      expect(lines[0]).toBe(NOT_DELIVERED);
      expect(lines[1]).toContain("⚠️ Grund: Funktioniert nicht");
    });

    it("not for a paid event whose event was created", async () => {
      vi.mocked(repo.isPurchaseCreditConsumed).mockResolvedValue(true);
      await withdraw({ product: "paid_event", fulfillment: "credit" });
      expect(repo.isPurchaseCreditConsumed).toHaveBeenCalledWith(PURCHASE_ID);
      expect(ownerText()).not.toContain("Leistung nicht erbracht");
      expect(ownerText()).toContain("Widerrufsrecht in der Regel erloschen");
      vi.mocked(repo.isPurchaseCreditConsumed).mockResolvedValue(false);
    });

    it("not for a paid event whose event was created and deleted afterwards", async () => {
      vi.mocked(repo.getEventCreatedByPurchase).mockResolvedValue(undefined);
      vi.mocked(repo.isPurchaseCreditConsumed).mockResolvedValue(true);
      await withdraw({ product: "paid_event", fulfillment: "credit" });
      expect(ownerText()).not.toContain("Leistung nicht erbracht");
      expect(ownerText()).toContain("Widerrufsrecht in der Regel erloschen");
      vi.mocked(repo.isPurchaseCreditConsumed).mockResolvedValue(false);
    });

    it("not for an unlocked purchase", async () => {
      await withdraw({ fulfillment: "unlocked" });
      expect(ownerText()).not.toContain("Leistung nicht erbracht");
    });
  });

  it("stores no reason without one (undefined or null)", async () => {
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow());
    vi.mocked(repo.requestWithdrawal).mockResolvedValue(withdrawn());
    expect(await withdrawPurchase("user-1", PURCHASE_ID, NOW)).toMatchObject({ ok: true, data: { withdrawalReason: null } });
    expect(repo.requestWithdrawal).toHaveBeenLastCalledWith(PURCHASE_ID, "user-1", null);
    expect(await withdrawPurchase("user-1", PURCHASE_ID, NOW, null)).toMatchObject({ ok: true });
    expect(repo.requestWithdrawal).toHaveBeenLastCalledWith(PURCHASE_ID, "user-1", null);
  });

  it("stores a valid reason, shows it to the owner and names it to the buyer", async () => {
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow());
    vi.mocked(repo.requestWithdrawal).mockResolvedValue(
      paidRow({ withdrawalRequestedAt: NOW, withdrawalReason: "not_working" }),
    );
    const result = await withdrawPurchase("user-1", PURCHASE_ID, NOW, "not_working");
    expect(result).toMatchObject({ ok: true, data: { withdrawalReason: "not_working" } });
    expect(repo.requestWithdrawal).toHaveBeenCalledWith(PURCHASE_ID, "user-1", "not_working");
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "info@gastzilla.de", text: expect.stringContaining("⚠️ Grund: Funktioniert nicht") }),
    );
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "anna@example.com", text: expect.stringContaining("Reason: It doesn't work") }),
    );
  });

  it.each(["other", "", 5, {}, ["not_working"]])("400 invalidRequest for the invalid reason %j, nothing stored", async (reason) => {
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow());
    expect(await withdrawPurchase("user-1", PURCHASE_ID, NOW, reason)).toEqual(fail(400, "invalidRequest"));
    expect(repo.requestWithdrawal).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("still succeeds when the event lookup after storing fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow());
    vi.mocked(repo.requestWithdrawal).mockResolvedValue(withdrawn());
    vi.mocked(getEventForNotification).mockRejectedValueOnce(new Error("db down"));
    expect(await withdrawPurchase("user-1", PURCHASE_ID, NOW)).toMatchObject({
      ok: true,
      data: { id: PURCHASE_ID, eventTitle: null, withdrawalRequestedAt: NOW.toISOString() },
    });
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("still succeeds when a mail fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow());
    vi.mocked(repo.requestWithdrawal).mockResolvedValue(withdrawn());
    vi.mocked(sendEmail).mockRejectedValue(new Error("smtp down"));
    expect(await withdrawPurchase("user-1", PURCHASE_ID, NOW)).toMatchObject({ ok: true });
    expect(error).toHaveBeenCalled();
    vi.mocked(sendEmail).mockResolvedValue(undefined);
    error.mockRestore();
  });
});

describe("getPurchaseInvoiceUrl", () => {
  const HOSTED = "https://invoice.stripe.com/i/acct_1/test_1";
  afterEach(() => vi.mocked(repo.getPurchase).mockReset());

  it("404 for a non-uuid, an unknown and another user's purchase", async () => {
    expect(await getPurchaseInvoiceUrl("user-1", "x")).toEqual(fail(404, "invalidRequest"));
    expect(await getPurchaseInvoiceUrl("user-1", 42)).toEqual(fail(404, "invalidRequest"));
    vi.mocked(repo.getPurchase).mockResolvedValue(undefined);
    expect(await getPurchaseInvoiceUrl("user-1", PURCHASE_ID)).toEqual(fail(404, "invalidRequest"));
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow({ userId: "other" }));
    expect(await getPurchaseInvoiceUrl("user-1", PURCHASE_ID)).toEqual(fail(404, "invalidRequest"));
    expect(sessionsRetrieve).not.toHaveBeenCalled();
  });

  it.each([
    ["no checkout session", { stripeSessionId: null }],
    ["a pending purchase", { status: "pending", paidAt: null }],
    ["an expired purchase", { status: "expired", paidAt: null }],
    ["a purchase of the other Stripe mode", { livemode: true }],
  ])("404 invoiceNotAvailable for %s, without asking Stripe", async (_name, overrides) => {
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow(overrides));
    expect(await getPurchaseInvoiceUrl("user-1", PURCHASE_ID)).toEqual(fail(404, "invoiceNotAvailable"));
    expect(sessionsRetrieve).not.toHaveBeenCalled();
  });

  it("404 invoiceNotAvailable when the session has no invoice (older purchases)", async () => {
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow());
    sessionsRetrieve.mockResolvedValue({ id: SESSION_ID, invoice: null });
    expect(await getPurchaseInvoiceUrl("user-1", PURCHASE_ID)).toEqual(fail(404, "invoiceNotAvailable"));
    expect(sessionsRetrieve).toHaveBeenCalledWith(SESSION_ID, { expand: ["invoice"] });
  });

  describe("right after the payment", () => {
    const PAID_AT = new Date("2026-12-08T10:00:00Z");
    const at = (minutes: number) => new Date(PAID_AT.getTime() + minutes * 60_000);

    it("404 invoicePending when the session has no invoice yet and the payment is under 5 minutes old", async () => {
      vi.mocked(repo.getPurchase).mockResolvedValue(paidRow({ paidAt: PAID_AT }));
      sessionsRetrieve.mockResolvedValue({ id: SESSION_ID, invoice: null });
      expect(await getPurchaseInvoiceUrl("user-1", PURCHASE_ID, at(4.9))).toEqual(fail(404, "invoicePending"));
    });

    it("404 invoiceNotAvailable once 5 minutes have passed", async () => {
      vi.mocked(repo.getPurchase).mockResolvedValue(paidRow({ paidAt: PAID_AT }));
      sessionsRetrieve.mockResolvedValue({ id: SESSION_ID, invoice: null });
      expect(await getPurchaseInvoiceUrl("user-1", PURCHASE_ID, at(5))).toEqual(fail(404, "invoiceNotAvailable"));
    });

    it("still returns the link when the invoice exists", async () => {
      vi.mocked(repo.getPurchase).mockResolvedValue(paidRow({ paidAt: PAID_AT }));
      sessionsRetrieve.mockResolvedValue({ id: SESSION_ID, invoice: { id: "in_1", hosted_invoice_url: HOSTED } });
      expect(await getPurchaseInvoiceUrl("user-1", PURCHASE_ID, at(1))).toEqual({ ok: true, data: { url: HOSTED } });
    });
  });

  it("404 invoiceNotAvailable when the invoice has no hosted page yet", async () => {
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow());
    sessionsRetrieve.mockResolvedValue({ id: SESSION_ID, invoice: { id: "in_1", hosted_invoice_url: null } });
    expect(await getPurchaseInvoiceUrl("user-1", PURCHASE_ID)).toEqual(fail(404, "invoiceNotAvailable"));
  });

  it("returns the hosted invoice page of a paid and of a refunded purchase", async () => {
    sessionsRetrieve.mockResolvedValue({ id: SESSION_ID, invoice: { id: "in_1", hosted_invoice_url: HOSTED } });
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow());
    expect(await getPurchaseInvoiceUrl("user-1", PURCHASE_ID)).toEqual({ ok: true, data: { url: HOSTED } });
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow({ status: "refunded" }));
    expect(await getPurchaseInvoiceUrl("user-1", PURCHASE_ID)).toEqual({ ok: true, data: { url: HOSTED } });
    expect(invoicesRetrieve).not.toHaveBeenCalled();
  });

  it("loads the invoice when the session only names it", async () => {
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow());
    sessionsRetrieve.mockResolvedValue({ id: SESSION_ID, invoice: "in_1" });
    invoicesRetrieve.mockResolvedValue({ id: "in_1", hosted_invoice_url: HOSTED });
    expect(await getPurchaseInvoiceUrl("user-1", PURCHASE_ID)).toEqual({ ok: true, data: { url: HOSTED } });
    expect(invoicesRetrieve).toHaveBeenCalledWith("in_1");
  });

  it("throws a Stripe error (the route answers 500)", async () => {
    vi.mocked(repo.getPurchase).mockResolvedValue(paidRow());
    sessionsRetrieve.mockRejectedValue(new Error("stripe down"));
    await expect(getPurchaseInvoiceUrl("user-1", PURCHASE_ID)).rejects.toThrow("stripe down");
  });
});

describe("paid event with \"Ohne GASTZILLA-Hinweis\" in one purchase", () => {
  const prices = ({ lookup_keys }: { lookup_keys: string[] }) =>
    Promise.resolve({
      data:
        lookup_keys[0] === "no_badge"
          ? [{ id: "price_nb", unit_amount: 99, currency: "eur" }]
          : [{ id: "price_1", unit_amount: 299, currency: "eur" }],
    });

  beforeEach(() => {
    pricesList.mockImplementation(prices);
  });

  it("starts one checkout with both items and remembers the add-on", async () => {
    const result = await startCheckout(USER, { ...base, product: "paid_event", noBadge: true }, "de");
    expect(result).toEqual({ ok: true, data: { url: "https://checkout.stripe.com/c/cs_1" } });
    expect(pricesList).toHaveBeenCalledWith({ lookup_keys: ["no_badge"], active: true });
    const params = sessionsCreate.mock.calls[0][0];
    expect(params.line_items).toEqual([
      { price: "price_1", quantity: 1, tax_rates: ["txr_de"] },
      { price: "price_nb", quantity: 1, tax_rates: ["txr_de"] },
    ]);
    expect(params.invoice_creation.invoice_data.description).toContain("ohne „made with Gastzilla“-Logo");
    expect(repo.insertPendingPurchase).toHaveBeenCalledWith(expect.objectContaining({ product: "paid_event", withNoBadge: true }));
  });

  it("adds it to unlocking an existing event", async () => {
    await startCheckout(USER, { ...base, product: "event_upgrade", eventId: EVENT_ID, noBadge: true }, "de");
    expect(sessionsCreate.mock.calls[0][0].line_items.map((item: { price: string }) => item.price)).toEqual([
      "price_1",
      "price_nb",
    ]);
    expect(repo.insertPendingPurchase).toHaveBeenCalledWith(
      expect.objectContaining({ product: "event_upgrade", eventId: EVENT_ID, withNoBadge: true }),
    );
  });

  it("409 when the event's badge is already hidden", async () => {
    vi.mocked(purchaseRepo.getEventBadgeHidden).mockResolvedValueOnce(true);
    expect(
      await startCheckout(USER, { ...base, product: "event_upgrade", eventId: EVENT_ID, noBadge: true }, "de"),
    ).toEqual(fail(409, "alreadyUnlocked"));
    expect(repo.insertPendingPurchase).not.toHaveBeenCalled();
  });

  it("buys only the event without the tick", async () => {
    await startCheckout(USER, { ...base, product: "paid_event" }, "de");
    expect(sessionsCreate.mock.calls[0][0].line_items).toHaveLength(1);
    expect(repo.insertPendingPurchase).toHaveBeenCalledWith(expect.objectContaining({ withNoBadge: false }));
  });

  it.each([
    [{ product: "theme", theme: THEME, noBadge: true }],
    [{ product: "no_badge", eventId: EVENT_ID, noBadge: true }],
    [{ product: "paid_event", noBadge: "yes" }],
  ])("400 for the add-on outside a whole event: %j", async (body) => {
    expect(await startCheckout(USER, { ...base, ...body }, "de")).toEqual(fail(400, "invalidRequest"));
    expect(repo.insertPendingPurchase).not.toHaveBeenCalled();
  });

  it("503 when the add-on's price is missing, nothing inserted", async () => {
    pricesList.mockImplementation(({ lookup_keys }: { lookup_keys: string[] }) =>
      lookup_keys[0] === "no_badge" ? Promise.resolve({ data: [] }) : prices({ lookup_keys }),
    );
    expect(await startCheckout(USER, { ...base, product: "paid_event", noBadge: true }, "de")).toEqual(
      fail(503, "checkoutUnavailable"),
    );
    expect(repo.insertPendingPurchase).not.toHaveBeenCalled();
  });

  describe("after paying", () => {
    const combined = (overrides: Record<string, unknown> = {}) =>
      paidRow({ product: "paid_event", eventId: null, amountCents: 398, withNoBadge: true, ...overrides });

    beforeEach(() => {
      sessionsRetrieve.mockResolvedValue(stripeSession({ amount_total: 398 }));
      vi.mocked(repo.getPurchase).mockResolvedValue(purchaseRow({ product: "paid_event", eventId: null, withNoBadge: true }));
      vi.mocked(repo.fulfillPurchase).mockResolvedValue({ fulfilled: true, purchase: combined() });
    });

    afterEach(() => {
      vi.mocked(repo.fulfillPurchase).mockReset();
      vi.mocked(repo.getPurchase).mockReset();
      vi.mocked(createEventForOwner).mockResolvedValue({ ok: true, data: { slug: "mein-event-ab12" } });
      vi.mocked(repo.hidePurchasedEventBadge).mockResolvedValue(true);
      sessionsRetrieve.mockReset();
    });

    it("hides the badge of the event it created, before the confirmation naming both items", async () => {
      const order: string[] = [];
      vi.mocked(repo.hidePurchasedEventBadge).mockImplementationOnce(async () => {
        order.push("badge");
        return true;
      });
      vi.mocked(sendEmail).mockImplementationOnce(async () => {
        order.push("mail");
      });
      await fulfillCheckout(SESSION_ID);
      expect(repo.hidePurchasedEventBadge).toHaveBeenCalledWith(PURCHASE_ID, "user-1", { slug: "mein-event-ab12" });
      expect(order).toEqual(["badge", "mail"]);
      const mail = vi.mocked(sendEmail).mock.calls[0][0];
      expect(mail.text).toContain("No “made with Gastzilla” logo");
      expect(mail.text).toContain("3.98");
    });

    it("hides the badge of the unlocked event, also when the upgrade became a credit", async () => {
      for (const fulfillment of ["unlocked", "credit"]) {
        vi.mocked(repo.hidePurchasedEventBadge).mockClear();
        vi.mocked(repo.fulfillPurchase).mockResolvedValue({
          fulfilled: true,
          purchase: combined({ product: "event_upgrade", eventId: EVENT_ID, fulfillment }),
        });
        await fulfillCheckout(SESSION_ID);
        expect(createEventForOwner).not.toHaveBeenCalled();
        expect(repo.hidePurchasedEventBadge).toHaveBeenCalledWith(PURCHASE_ID, "user-1", { eventId: EVENT_ID });
      }
    });

    it("hides nothing when the purchase had no effect", async () => {
      vi.mocked(repo.fulfillPurchase).mockResolvedValue({
        fulfilled: true,
        purchase: combined({ product: "event_upgrade", eventId: EVENT_ID, fulfillment: "no_effect" }),
      });
      await fulfillCheckout(SESSION_ID);
      expect(repo.hidePurchasedEventBadge).not.toHaveBeenCalled();
    });

    it("checks the paid amount against the sum of both prices", async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
      await fulfillCheckout(SESSION_ID);
      expect(error).not.toHaveBeenCalled();
      sessionsRetrieve.mockResolvedValue(stripeSession({ amount_total: 299 }));
      vi.mocked(repo.fulfillPurchase).mockResolvedValue({ fulfilled: true, purchase: combined({ amountCents: 299 }) });
      vi.mocked(sendEmail).mockClear();
      await fulfillCheckout(SESSION_ID);
      expect(error).toHaveBeenCalledWith(expect.stringContaining("the shop price is 398 eur"));
      error.mockRestore();
    });

    it("hides no badge and logs it when the event could not be created", async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.mocked(createEventForOwner).mockResolvedValueOnce({ ok: false, status: 403, error: err("noQuota") });
      await expect(fulfillCheckout(SESSION_ID)).resolves.toBeUndefined();
      expect(repo.hidePurchasedEventBadge).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledWith(expect.stringContaining("badge"));
      error.mockRestore();
    });

    it("logs it when the badge could not be hidden and still confirms", async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.mocked(repo.hidePurchasedEventBadge).mockRejectedValueOnce(new Error("db down"));
      await expect(fulfillCheckout(SESSION_ID)).resolves.toBeUndefined();
      expect(error).toHaveBeenCalled();
      expect(repo.markConfirmationSent).toHaveBeenCalledWith(PURCHASE_ID);
      error.mockRestore();
    });
  });

  it("names both items in \"Meine Käufe\"", async () => {
    vi.mocked(repo.listPurchases).mockResolvedValue([
      { ...(paidRow({ product: "paid_event", eventId: null, amountCents: 398, withNoBadge: true }) as object), eventTitle: "Fest" },
    ] as never);
    const [item] = await listMyPurchases("user-1", new Date("2026-12-10T10:00:00Z"));
    expect(item).toMatchObject({ product: "paid_event", withNoBadge: true, amountCents: 398 });
    vi.mocked(repo.listPurchases).mockReset();
  });
});
