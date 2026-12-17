import { and, desc, eq, getTableColumns, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { events, purchases, userEntitlements, type PurchaseRecord } from "@/db/schema";
import type { Locale } from "@/i18n/config";
import {
  fulfillmentFor,
  fulfillmentResult,
  refundRollback,
  REFUND_FALLBACK_THEME,
  type FulfillmentAction,
  type PurchaseProduct,
  type WithdrawalReason,
} from "@/lib/checkout";
import { isEventPlan, type EventPlan } from "@/lib/event-plan";
import { NO_BADGE_FEATURE, PAID_EVENT_FEATURE, themeFeatureKey } from "@/lib/features";
import { THEME_LABELS, type ThemeKey } from "@/lib/theme-presets";
import { lockUserLedger, type DbTransaction } from "@/repositories/entitlement-repository";
import { STRIPE_SOURCE } from "@/repositories/purchase-repository";

// The only code that reads and writes `purchases` (one row per Stripe
// checkout) and grants the ledger rows of a paid checkout.

// Both consent columns get the moment the buyer ticked the checkboxes.
export async function insertPendingPurchase(input: {
  userId: string;
  product: PurchaseProduct;
  eventId: string | null;
  theme: ThemeKey | null;
  returnPath: string;
  locale: Locale;
  livemode: boolean;
  consentAt: Date;
  withNoBadge?: boolean;
}): Promise<string> {
  const [row] = await getDb()
    .insert(purchases)
    .values({
      userId: input.userId,
      product: input.product,
      eventId: input.eventId,
      theme: input.theme,
      returnPath: input.returnPath,
      locale: input.locale,
      livemode: input.livemode,
      consentWaiverAt: input.consentAt,
      consentMinorAt: input.consentAt,
      withNoBadge: input.withNoBadge ?? false,
    })
    .returning({ id: purchases.id });
  return row.id;
}

export async function setPurchaseSession(id: string, sessionId: string): Promise<void> {
  await getDb().update(purchases).set({ stripeSessionId: sessionId }).where(eq(purchases.id, id));
}

// Only for a pending row whose Stripe session could not be created.
export async function deletePurchase(id: string): Promise<void> {
  await getDb().delete(purchases).where(eq(purchases.id, id));
}

export async function getPurchase(id: string): Promise<PurchaseRecord | undefined> {
  const [row] = await getDb().select().from(purchases).where(eq(purchases.id, id));
  return row;
}

export async function getPurchaseBySession(sessionId: string): Promise<PurchaseRecord | undefined> {
  const [row] = await getDb().select().from(purchases).where(eq(purchases.stripeSessionId, sessionId));
  return row;
}

// Marks a pending purchase paid and grants what it buys, in one transaction
// under the buyer's ledger lock. Only the call that moves the row from
// pending to paid grants anything ("fulfilled: false" = already handled, e.g.
// a repeated webhook); then the current row is returned unchanged.
export async function fulfillPurchase(
  id: string,
  payment: { paymentIntentId: string | null; amountCents: number | null; currency: string | null },
  eventOver: boolean,
): Promise<{ fulfilled: boolean; purchase: PurchaseRecord }> {
  return getDb().transaction(async (tx) => {
    const [current] = await tx.select().from(purchases).where(eq(purchases.id, id));
    if (!current) throw new Error(`Purchase ${id} not found`);
    if (current.userId) await lockUserLedger(tx, current.userId);

    const paidAt = new Date();
    const [paid] = await tx
      .update(purchases)
      .set({
        status: "paid",
        paidAt,
        stripePaymentIntentId: payment.paymentIntentId,
        amountCents: payment.amountCents,
        currency: payment.currency,
      })
      .where(and(eq(purchases.id, id), eq(purchases.status, "pending")))
      .returning();
    if (!paid) {
      const [latest] = await tx.select().from(purchases).where(eq(purchases.id, id));
      return { fulfilled: false, purchase: latest ?? current };
    }

    const buyerId = paid.userId;
    const theme =
      paid.theme !== null && Object.hasOwn(THEME_LABELS, paid.theme) ? (paid.theme as ThemeKey) : null;
    const event = paid.eventId ? await readEventState(tx, paid.eventId) : null;
    const themeOwned = buyerId && theme ? await ownsFeature(tx, buyerId, themeFeatureKey(theme)) : false;

    let action = fulfillmentFor(paid.product as PurchaseProduct, buyerId, {
      buyerExists: buyerId !== null,
      eventOver,
      event,
      themeOwned,
    });
    // A theme purchase without a known theme can't unlock anything.
    if (action === "unlock_theme" && !theme) action = "no_effect";
    if (buyerId) {
      action = await applyAction(tx, action, { purchaseId: id, buyerId, eventId: paid.eventId, theme, at: paidAt });
    }

    const [fulfilled] = await tx
      .update(purchases)
      .set({ fulfillment: fulfillmentResult(action) })
      .where(eq(purchases.id, id))
      .returning();
    return { fulfilled: true, purchase: fulfilled };
  });
}

// The event a "Weiteres Event" purchase created: the purchase's own credit,
// consumed by that event. Undefined while it is unused (creating failed) or
// once the event is gone.
export async function getEventCreatedByPurchase(
  purchaseId: string,
): Promise<{ slug: string; title: string } | undefined> {
  const [row] = await getDb()
    .select({ slug: events.slug, title: events.title })
    .from(userEntitlements)
    .innerJoin(events, eq(events.id, userEntitlements.consumedEventId))
    .where(and(eq(userEntitlements.purchaseId, purchaseId), eq(userEntitlements.feature, PAID_EVENT_FEATURE)))
    .limit(1);
  return row;
}

// Whether the credit of a "Weiteres Event" purchase was ever spent on an
// event - also when that event was deleted later (the ledger row keeps
// consumed_event_id, it has no FK). The service was performed then.
export async function isPurchaseCreditConsumed(purchaseId: string): Promise<boolean> {
  const [row] = await getDb()
    .select({ id: userEntitlements.id })
    .from(userEntitlements)
    .where(
      and(
        eq(userEntitlements.purchaseId, purchaseId),
        eq(userEntitlements.feature, PAID_EVENT_FEATURE),
        isNotNull(userEntitlements.consumedEventId),
      ),
    )
    .limit(1);
  return row !== undefined;
}

// "Ohne GASTZILLA-Hinweis" bought with a whole event: hides the badge of the
// event the purchase created (by its slug) or unlocked (by its id) - the
// buyer's own only - and books it on the purchase, so a refund shows the
// badge again. False when the event is gone or its badge is already hidden.
export async function hidePurchasedEventBadge(
  purchaseId: string,
  buyerId: string,
  target: { slug: string } | { eventId: string },
): Promise<boolean> {
  return getDb().transaction(async (tx) => {
    await lockUserLedger(tx, buyerId);
    const at = new Date();
    const [hidden] = await tx
      .update(events)
      .set({ badgeHidden: true, updatedAt: at })
      .where(
        and(
          "slug" in target ? eq(events.slug, target.slug) : eq(events.id, target.eventId),
          eq(events.ownerId, buyerId),
          eq(events.badgeHidden, false),
        ),
      )
      .returning({ id: events.id });
    if (!hidden) return false;
    await tx.insert(userEntitlements).values({
      userId: buyerId,
      feature: NO_BADGE_FEATURE,
      quantity: 1,
      source: STRIPE_SOURCE,
      purchaseId,
      consumedEventId: hidden.id,
      consumedAt: at,
    });
    return true;
  });
}

async function readEventState(
  tx: DbTransaction,
  eventId: string,
): Promise<{ ownerId: string | null; plan: EventPlan; badgeHidden: boolean } | null> {
  const [event] = await tx
    .select({ ownerId: events.ownerId, plan: events.plan, badgeHidden: events.badgeHidden })
    .from(events)
    .where(eq(events.id, eventId));
  if (!event) return null;
  return {
    ownerId: event.ownerId,
    plan: isEventPlan(event.plan) ? event.plan : "free",
    badgeHidden: event.badgeHidden,
  };
}

async function ownsFeature(tx: DbTransaction, userId: string, feature: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: userEntitlements.id })
    .from(userEntitlements)
    .where(and(eq(userEntitlements.userId, userId), eq(userEntitlements.feature, feature)))
    .limit(1);
  return row !== undefined;
}

// Writes what the action grants and returns the action actually applied:
// the event updates only match while the event is still in the state that
// was read, otherwise an upgrade becomes a credit and a badge purchase has
// no effect (e.g. the event was deleted or the badge hidden in between).
async function applyAction(
  tx: DbTransaction,
  action: FulfillmentAction,
  target: { purchaseId: string; buyerId: string; eventId: string | null; theme: ThemeKey | null; at: Date },
): Promise<FulfillmentAction> {
  const row = { userId: target.buyerId, quantity: 1, source: STRIPE_SOURCE, purchaseId: target.purchaseId };
  const { eventId, buyerId, at } = target;

  if (action === "upgrade_event" && eventId) {
    const [upgraded] = await tx
      .update(events)
      .set({ plan: "paid", updatedAt: at })
      .where(and(eq(events.id, eventId), eq(events.ownerId, buyerId), eq(events.plan, "free")))
      .returning({ id: events.id });
    if (upgraded) {
      await tx
        .insert(userEntitlements)
        .values({ ...row, feature: PAID_EVENT_FEATURE, consumedEventId: eventId, consumedAt: at });
      return action;
    }
    action = "credit_instead";
  }

  if (action === "add_credit" || action === "credit_instead") {
    await tx.insert(userEntitlements).values({ ...row, feature: PAID_EVENT_FEATURE });
    return action;
  }

  if (action === "unlock_theme" && target.theme) {
    await tx.insert(userEntitlements).values({ ...row, feature: themeFeatureKey(target.theme) });
    return action;
  }

  if (action === "hide_badge" && eventId) {
    const [hidden] = await tx
      .update(events)
      .set({ badgeHidden: true, updatedAt: at })
      .where(and(eq(events.id, eventId), eq(events.ownerId, buyerId), eq(events.badgeHidden, false)))
      .returning({ id: events.id });
    if (!hidden) return "no_effect";
    await tx
      .insert(userEntitlements)
      .values({ ...row, feature: NO_BADGE_FEATURE, consumedEventId: eventId, consumedAt: at });
    return action;
  }

  return "no_effect";
}

// Only an expired session of a still pending purchase.
export async function markPurchaseExpired(sessionId: string): Promise<void> {
  await getDb()
    .update(purchases)
    .set({ status: "expired" })
    .where(and(eq(purchases.stripeSessionId, sessionId), eq(purchases.status, "pending")));
}

// paid -> refunded, and takes back what the purchase granted (refundRollback):
// the design (the buyer's free events using it fall back to a free colour
// design, unless the buyer still owns it some other way), the event bought or
// upgraded with it (deleted together with its guests) and a hidden badge.
// Under the buyer's ledger lock so a credit isn't spent while it is removed.
// Undefined = no paid purchase with this payment (unknown or already refunded).
export async function refundPurchase(
  paymentIntentId: string,
): Promise<(PurchaseRecord & { deletedEvents: { id: string; ownerId: string }[] }) | undefined> {
  return getDb().transaction(async (tx) => {
    const [current] = await tx
      .select({ userId: purchases.userId })
      .from(purchases)
      .where(eq(purchases.stripePaymentIntentId, paymentIntentId));
    if (!current) return undefined;
    if (current.userId) await lockUserLedger(tx, current.userId);

    const now = new Date();
    const [refunded] = await tx
      .update(purchases)
      .set({ status: "refunded", refundedAt: now })
      .where(and(eq(purchases.stripePaymentIntentId, paymentIntentId), eq(purchases.status, "paid")))
      .returning();
    if (!refunded) return undefined;

    const granted = await tx
      .select({ id: userEntitlements.id, feature: userEntitlements.feature, consumedEventId: userEntitlements.consumedEventId })
      .from(userEntitlements)
      .where(eq(userEntitlements.purchaseId, refunded.id));
    const rollback = refundRollback(granted);

    if (rollback.entitlementIds.length > 0) {
      await tx.delete(userEntitlements).where(inArray(userEntitlements.id, rollback.entitlementIds));
    }

    const buyerId = refunded.userId;
    if (!buyerId) return { ...refunded, deletedEvents: [] };
    let deletedEvents: { id: string; ownerId: string }[] = [];
    const ownEvent = (ids: string[]) => and(inArray(events.id, ids), eq(events.ownerId, buyerId));

    if (rollback.deleteEventIds.length > 0) {
      const removed = await tx
        .delete(events)
        .where(ownEvent(rollback.deleteEventIds))
        .returning({ id: events.id, ownerId: events.ownerId });
      // ownEvent matches on ownerId, so it is always the buyer here.
      deletedEvents = removed.map((event) => ({ id: event.id, ownerId: buyerId }));
    }
    if (rollback.showBadgeEventIds.length > 0) {
      await tx.update(events).set({ badgeHidden: false, updatedAt: now }).where(ownEvent(rollback.showBadgeEventIds));
    }
    for (const theme of rollback.removedThemes) {
      if (await ownsFeature(tx, buyerId, themeFeatureKey(theme))) continue;
      await tx
        .update(events)
        .set({ theme: REFUND_FALLBACK_THEME, updatedAt: now })
        .where(and(eq(events.ownerId, buyerId), eq(events.theme, theme), eq(events.plan, "free")));
    }
    return { ...refunded, deletedEvents };
  });
}

export async function markConfirmationSent(id: string): Promise<void> {
  await getDb().update(purchases).set({ confirmationSentAt: new Date() }).where(eq(purchases.id, id));
}

// Paid purchases whose confirmation e-mail is still missing (paid before the
// given time, so a mail being sent right now isn't picked up twice).
export async function getPaidWithoutConfirmation(paidBefore: Date): Promise<PurchaseRecord[]> {
  return getDb()
    .select()
    .from(purchases)
    .where(
      and(eq(purchases.status, "paid"), isNull(purchases.confirmationSentAt), lt(purchases.paidAt, paidBefore)),
    );
}

// Paid purchases of one mode (test or live) that unlocked nothing and are
// not refunded yet (the owner refunds them in Stripe; the refund webhook then
// marks them refunded).
export async function getPaidWithoutEffect(livemode: boolean): Promise<PurchaseRecord[]> {
  return getDb()
    .select()
    .from(purchases)
    .where(
      and(
        eq(purchases.status, "paid"),
        eq(purchases.fulfillment, "no_effect"),
        eq(purchases.livemode, livemode),
      ),
    )
    .orderBy(purchases.paidAt);
}

// Records the buyer's withdrawal request once: only the buyer's own paid
// purchase without an earlier request matches (the 14-day window is checked
// by the caller). The reason is optional. Undefined = nothing updated.
export async function requestWithdrawal(
  id: string,
  userId: string,
  reason: WithdrawalReason | null,
): Promise<PurchaseRecord | undefined> {
  const [row] = await getDb()
    .update(purchases)
    .set({ withdrawalRequestedAt: new Date(), withdrawalReason: reason })
    .where(
      and(
        eq(purchases.id, id),
        eq(purchases.userId, userId),
        eq(purchases.status, "paid"),
        isNull(purchases.withdrawalRequestedAt),
      ),
    )
    .returning();
  return row;
}

// The user's paid and refunded purchases of one mode (test or live), newest
// first, with the event title (null once the event is deleted).
export async function listPurchases(
  userId: string,
  livemode: boolean,
): Promise<(PurchaseRecord & { eventTitle: string | null })[]> {
  return getDb()
    .select({ ...getTableColumns(purchases), eventTitle: events.title })
    .from(purchases)
    .leftJoin(events, eq(events.id, purchases.eventId))
    .where(
      and(
        eq(purchases.userId, userId),
        eq(purchases.livemode, livemode),
        inArray(purchases.status, ["paid", "refunded"]),
      ),
    )
    .orderBy(sql`${purchases.paidAt} desc nulls last`, desc(purchases.createdAt));
}
