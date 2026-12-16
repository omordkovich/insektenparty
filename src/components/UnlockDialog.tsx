"use client";

import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { withoutCheckoutParam } from "@/lib/checkout";
import { designSlugPath } from "@/lib/design-slugs";
import { localizedPath } from "@/lib/page-metadata";
import type { PaymentMode } from "@/lib/payments";
import { PAID_EVENT_FEATURE_KEYS, PRODUCTS, formatPrice, paymentMethodsText, vatNoteKey } from "@/lib/products";
import { THEME_ASSETS, themeLabel, type ThemeKey } from "@/lib/theme-presets";
import { Button, buttonClassName } from "./Button";
import { LegalLink } from "./LegalLink";
import { Modal } from "./Modal";
import { themePortalTarget } from "./themePortalTarget";

/** What was unlocked: the whole event (or a credit for the event being
 *  created), only the one design, or the event without the badge. */
export type UnlockScope = "event" | "theme" | "no_badge";

type UnlockDialogProps = (
  | {
      /** A free event becomes a paid one. */
      kind: "event";
      eventId: string;
    }
  | {
      /** A further paid event. With Stripe the server creates it right with
       *  the payment (nothing is asked before); with dummy purchases a credit
       *  is bought and the create dialog follows. An unused credit is spent
       *  by the caller (creating a paid event). */
      kind: "credit";
      /** Stripe: the design of the event created with the payment. */
      theme?: ThemeKey;
      /** Bought instead of the still unused free event: not "Weiteres Event". */
      insteadOfFree?: boolean;
      /** "Ohne GASTZILLA-Hinweis" ticked before (plan choice): the tick
       *  below starts set. */
      noBadge?: boolean;
    }
  | {
      /** A locked design: just this design, or the whole event. With an
       *  eventId the event is upgraded; without one (create dialog) a credit
       *  is bought for the event being created. */
      kind: "theme";
      theme: ThemeKey;
      eventId?: string;
      /** Create dialog: the whole event can't be bought before the event
       *  exists - a hint says so instead (an unused credit can still be
       *  spent). */
      createFirst?: boolean;
      /** The event's badge is already hidden: "Ohne GASTZILLA-Hinweis" is
       *  not offered with the whole event. */
      badgeHidden?: boolean;
    }
  | {
      kind: "no_badge";
      eventId: string;
    }
) & {
  eventCredits: number;
  paymentMode: PaymentMode;
  /** Stripe: where the buyer comes back to after paying or cancelling - a
   *  same-site path, optionally per way (scope). Default: the current page. */
  returnPath?: string | ((scope: UnlockScope) => string);
  onUnlockedAction: (scope: UnlockScope) => void;
  onCloseAction: () => void;
};

type PurchaseBody =
  | { product: "paid_event"; theme?: ThemeKey; noBadge?: true }
  | { product: "event_upgrade"; eventId: string; noBadge?: true }
  | { product: "theme"; theme: ThemeKey }
  | { product: "no_badge"; eventId: string };

// One way to unlock: what it costs and what the button sends. body null =
// an unused credit is spent by the caller itself (creating a paid event).
type UnlockWay = {
  scope: UnlockScope;
  heading?: string;
  priceCents: number;
  usesCredit: boolean;
  body: PurchaseBody | null;
};

const TITLE_KEYS = {
  event: "diesesEventFreischalten",
  credit: "eventFreischalten",
  theme: "unlockDesign",
  no_badge: "noBadge",
} as const satisfies Record<UnlockDialogProps["kind"], string>;

// The "Freischalten" dialog behind every locked spot. With Stripe the button
// leads to the payment page (after the two required ticks); with dummy
// purchases (PAYMENTS_DUMMY) it unlocks without paying; with payments off
// only the price is shown. An unused event credit is always spent first.
// Portalled to the themed page root so it stacks above the dialog it was
// opened from.
export function UnlockDialog(props: UnlockDialogProps) {
  const t = useTranslations("eventDialog");
  const tPlan = useTranslations("planChoice");
  const locale = useLocale();
  const PAID_EVENT_FEATURES = PAID_EVENT_FEATURE_KEYS.map((key) => t(key));
  const FAILED_ERROR = t("dasFreischaltenHatNicht");
  const { kind, eventCredits, paymentMode, returnPath, onUnlockedAction, onCloseAction } = props;
  const router = useRouter();
  const titleId = useId();
  const wayId = useId();
  const waiverId = useId();
  const minorId = useId();
  const consentHintId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consentWaiver, setConsentWaiver] = useState(false);
  const [consentMinor, setConsentMinor] = useState(false);
  // "Ohne GASTZILLA-Hinweis" bought along with the whole event.
  const [addNoBadge, setAddNoBadge] = useState(props.kind === "credit" && props.noBadge === true);
  const noBadgeId = useId();
  // The way whose payment page is being opened (its button says so).
  const [checkoutScope, setCheckoutScope] = useState<UnlockScope | null>(null);
  const consented = consentWaiver && consentMinor;

  // Back from the payment page with the browser's back button: the page may
  // come from the back/forward cache with the dialog still busy.
  useEffect(() => {
    function onPageShow(event: PageTransitionEvent) {
      if (!event.persisted) return;
      setBusy(false);
      setCheckoutScope(null);
    }
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);
  const hasCredit = eventCredits > 0;
  // The design's public page (colour designs have none).
  const previewPath = props.kind === "theme" ? designSlugPath(props.theme, locale) : undefined;
  const previewHref = previewPath ? localizedPath(previewPath, locale) : undefined;

  // The whole event: an existing event is upgraded (the server spends a
  // credit first); for the event being created a credit is bought - unless
  // one is left, which the create request then spends.
  const wholeEvent = (eventId: string | undefined): UnlockWay => ({
    scope: "event",
    priceCents: PRODUCTS.paid_event.priceCents,
    usesCredit: hasCredit,
    body: eventId ? { product: "event_upgrade", eventId } : hasCredit ? null : { product: "paid_event" },
  });

  // "Ohne GASTZILLA-Hinweis" can be added to a whole event paid now with
  // Stripe (a new event or "Ganzes Event freischalten" in the design
  // dialog), unless the event's badge is already hidden.
  const offersNoBadge =
    paymentMode === "stripe" &&
    !hasCredit &&
    (props.kind === "credit" || (props.kind === "theme" && props.badgeHidden !== true));
  const addsNoBadge = offersNoBadge && addNoBadge;
  const withAddOn = (way: UnlockWay): UnlockWay =>
    addsNoBadge && way.body && (way.body.product === "paid_event" || way.body.product === "event_upgrade")
      ? { ...way, priceCents: way.priceCents + PRODUCTS.no_badge.priceCents, body: { ...way.body, noBadge: true } }
      : way;
  const creditWay = withAddOn(wholeEvent(undefined));
  const themeWholeEvent = withAddOn(wholeEvent(props.kind === "theme" ? props.eventId : undefined));

  // The price in it follows the tick.
  const wholeEventHeading = t("ganzesEventFreischaltenPricecents", {
    priceCents: formatPrice(themeWholeEvent.priceCents, locale),
  });
  // Create dialog without a credit: no whole-event purchase, a hint instead.
  const createFirst = props.kind === "theme" && props.createFirst === true && !hasCredit;

  const ways: UnlockWay[] =
    props.kind === "event"
      ? [wholeEvent(props.eventId)]
      : props.kind === "credit"
        ? [creditWay]
        : props.kind === "theme"
          ? [
              {
                scope: "theme",
                heading: t("onlyThisDesign", { price: formatPrice(PRODUCTS.theme.priceCents, locale) }),
                priceCents: PRODUCTS.theme.priceCents,
                usesCredit: false,
                body: { product: "theme", theme: props.theme },
              },
              ...(createFirst ? [] : [{ ...themeWholeEvent, heading: wholeEventHeading }]),
            ]
          : [
              {
                scope: "no_badge",
                priceCents: PRODUCTS.no_badge.priceCents,
                usesCredit: false,
                body: { product: "no_badge", eventId: props.eventId },
              },
            ];

  // Stripe: the ticks are needed as soon as one way costs money.
  const needsConsent = paymentMode === "stripe" && ways.some((way) => !way.usesCredit);
  // Next to every price (PAngV).
  const vatNote = t(vatNoteKey());

  // Under a pay button while it is disabled for missing ticks: why.
  const showsConsentHint = (way: UnlockWay) => paymentMode === "stripe" && !way.usesCredit && !consented;
  const consentHint = (way: UnlockWay, className: string) =>
    showsConsentHint(way) ? (
      <p id={`${consentHintId}-${way.scope}`} className={className}>
        {t("checkoutConsentHint")}
      </p>
    ) : null;

  async function unlock(way: UnlockWay) {
    if (busy) return;
    if (!way.body) {
      onCloseAction();
      onUnlockedAction(way.scope);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(way.body),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error ?? FAILED_ERROR);
        setBusy(false);
        return;
      }
      onCloseAction();
      onUnlockedAction(way.scope);
      // Entitlements, plan and badge are all server-rendered props.
      router.refresh();
    } catch {
      setError(FAILED_ERROR);
      setBusy(false);
    }
  }

  // Stripe: the server creates the checkout, the browser goes to it. The
  // dialog stays busy until the payment page has loaded.
  async function checkout(way: UnlockWay) {
    if (busy || !way.body || !consented) return;
    setBusy(true);
    setCheckoutScope(way.scope);
    setError(null);
    const target =
      typeof returnPath === "function"
        ? returnPath(way.scope)
        : (returnPath ?? withoutCheckoutParam(window.location.pathname, window.location.search));
    // A further event: the design it is created with.
    const body =
      props.kind === "credit" && props.theme && way.body.product === "paid_event"
        ? { ...way.body, theme: props.theme }
        : way.body;
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, returnPath: target, consentWaiver: true, consentMinor: true }),
      });
      const payload = (await response.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!response.ok || !payload?.url) {
        setError(payload?.error ?? FAILED_ERROR);
        setBusy(false);
        setCheckoutScope(null);
        return;
      }
      window.location.assign(payload.url);
    } catch {
      setError(FAILED_ERROR);
      setBusy(false);
      setCheckoutScope(null);
    }
  }

  function renderAction(way: UnlockWay, describedBy?: string) {
    if (way.usesCredit) {
      return (
        <Button variant="primary" onClick={() => unlock(way)} disabled={busy} aria-describedby={describedBy}>
          {busy ? t("unlocking") : t("mitVorhandenemEventGuthaben")}
        </Button>
      );
    }
    if (paymentMode === "stripe") {
      const hint = showsConsentHint(way) ? `${consentHintId}-${way.scope}` : undefined;
      return (
        <Button
          variant="primary"
          onClick={() => checkout(way)}
          disabled={busy || !consented}
          aria-describedby={[describedBy, hint].filter(Boolean).join(" ") || undefined}
        >
          {checkoutScope === way.scope ? t("checkoutRedirecting") : t("continueToPayment")}
        </Button>
      );
    }
    if (paymentMode === "dummy") {
      return (
        <Button variant="primary" onClick={() => unlock(way)} disabled={busy} aria-describedby={describedBy}>
          {busy ? t("unlocking") : "Freischalten (Test, ohne Zahlung)"}
        </Button>
      );
    }
    // No way to pay yet: the price above stays, without a button.
    return null;
  }

  // "Ohne GASTZILLA-Hinweis" with the whole event: the price follows the tick.
  const noBadgeField = offersNoBadge ? (
    <div className="mt-3 flex items-start gap-2 text-left text-sm">
      <input
        id={noBadgeId}
        type="checkbox"
        checked={addNoBadge}
        disabled={busy}
        onChange={(event) => setAddNoBadge(event.target.checked)}
        aria-describedby={`${noBadgeId}-hint`}
        className="mt-0.5 h-5 w-5 shrink-0 rounded border-leaf/40"
      />
      <div>
        <label htmlFor={noBadgeId} className="font-semibold">
          {tPlan("noBadgeOption", { price: formatPrice(PRODUCTS.no_badge.priceCents, locale) })}
        </label>
        <p id={`${noBadgeId}-hint`} className="text-xs text-muted">
          {tPlan("noBadgeHint")}
        </p>
      </div>
    </div>
  ) : null;

  // Stripe: the two required ticks and the legal texts, once per dialog.
  const consentFields = needsConsent ? (
    <div className="mt-4 space-y-2 text-left">
      <div className="flex items-start gap-2 text-sm">
        <input
          id={waiverId}
          type="checkbox"
          required
          checked={consentWaiver}
          disabled={busy}
          onChange={(event) => setConsentWaiver(event.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 rounded border-leaf/40"
        />
        <label htmlFor={waiverId}>{t("checkoutWaiver")}</label>
      </div>
      <div className="flex items-start gap-2 text-sm">
        <input
          id={minorId}
          type="checkbox"
          required
          checked={consentMinor}
          disabled={busy}
          onChange={(event) => setConsentMinor(event.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 rounded border-leaf/40"
        />
        <label htmlFor={minorId}>{t("checkoutMinor")}</label>
      </div>
      <p className="text-xs text-muted">
        {t.rich("checkoutLegal", {
          terms: (chunks) => (
            <LegalLink document="terms" className="underline underline-offset-2 hover:text-leaf-dark">
              {chunks}
            </LegalLink>
          ),
          withdrawal: (chunks) => (
            <LegalLink document="withdrawal" className="underline underline-offset-2 hover:text-leaf-dark">
              {chunks}
            </LegalLink>
          ),
        })}
      </p>
    </div>
  ) : null;

  // "Event erstellen" with payment: the event is created right after paying.
  const buysAnotherEvent = kind === "credit" && paymentMode === "stripe" && !ways[0].usesCredit;

  const creditNote =
    eventCredits === 1
      ? t("duHastEinEvent")
      : t("duHastEventcreditsEvent", { eventCredits });

  return createPortal(
    <Modal titleId={titleId} onCloseAction={onCloseAction} closeDisabled={busy}>
      <h2 id={titleId} className="pr-8 font-display text-2xl text-leaf-dark">
        {buysAnotherEvent && !(props.kind === "credit" && props.insteadOfFree) ? t("weiteresEvent") : t(TITLE_KEYS[kind])}
      </h2>
      {buysAnotherEvent ? <p className="mt-2 text-sm text-muted">{t("weiteresEventHint")}</p> : null}

      {props.kind === "theme" ? (
        <>
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-leaf/20 bg-leaf/5 p-3">
            <Image
              src={THEME_ASSETS[props.theme].logo}
              alt=""
              width={64}
              height={64}
              className="h-16 w-16 shrink-0 object-contain"
            />
            <p className="min-w-0 flex-1 font-semibold text-leaf-dark">{themeLabel(props.theme, locale)}</p>
            {previewHref ? (
              // New tab: the dialog it was opened from keeps everything typed so far.
              <a
                href={previewHref}
                target="_blank"
                rel="noopener"
                className={`${buttonClassName("outline")} shrink-0`}
              >
                {t("preview")}
              </a>
            ) : null}
          </div>
          {consentFields}
          <div className="mt-4 space-y-3">
            {ways.map((way, index) => (
              <div key={way.scope} className="rounded-2xl border border-leaf/20 p-3">
                <p id={`${wayId}-${index}`} className="text-sm font-bold text-leaf-dark">
                  {way.heading}
                </p>
                <p className="text-xs text-muted">{vatNote}</p>
                {way.scope === "event" ? (
                  <p className="mt-1 text-xs text-muted">{PAID_EVENT_FEATURES.join(" · ")}</p>
                ) : (
                  <p className="mt-1 text-xs text-muted">{t("furAlleDeineEvents")}</p>
                )}
                {way.usesCredit ? <p className="mt-1 text-xs text-muted">{creditNote}</p> : null}
                {way.scope === "event" ? noBadgeField : null}
                <div className="mt-3">
                  {renderAction(way, `${wayId}-${index}`)}
                  {consentHint(way, "mt-1 text-xs text-muted")}
                </div>
              </div>
            ))}
            {createFirst ? (
              <div className="rounded-2xl border border-leaf/20 p-3">
                <p className="text-sm font-bold text-leaf-dark">{wholeEventHeading}</p>
                <p className="text-xs text-muted">{vatNote}</p>
                <p className="mt-1 text-xs text-muted">{PAID_EVENT_FEATURES.join(" · ")}</p>
                <p className="mt-2 text-sm">{t("createFirstThenUnlock")}</p>
              </div>
            ) : null}
          </div>
        </>
      ) : (
        <>
          {kind === "no_badge" ? (
            <p className="mt-4 text-sm">
              {t("dasLogoMadeWith")}
            </p>
          ) : (
            <>
              <p className="mt-4 text-sm">{t("einFreigeschaltetesEventKann")}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {PAID_EVENT_FEATURES.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
            </>
          )}
          {props.kind === "credit" ? noBadgeField : null}
          {addsNoBadge ? (
            <dl className="mt-4 space-y-1 text-sm">
              <div className="flex justify-between gap-4">
                <dt>{t("lineUnlockedEvent")}</dt>
                <dd>{formatPrice(PRODUCTS.paid_event.priceCents, locale)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt>{t("noBadge")}</dt>
                <dd>{formatPrice(PRODUCTS.no_badge.priceCents, locale)}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-leaf/20 pt-1 text-lg font-bold text-leaf-dark">
                <dt>{t("lineTotal")}</dt>
                <dd>{formatPrice(ways[0].priceCents, locale)}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-4 text-lg font-bold text-leaf-dark">
              {formatPrice(ways[0].priceCents, locale)}
              <span className="text-sm font-normal text-muted"> {t("proEvent")}</span>
            </p>
          )}
          <p className="text-xs text-muted">{vatNote}</p>
          {ways[0].usesCredit ? <p className="mt-1 text-sm text-muted">{creditNote}</p> : null}
          {consentFields}
        </>
      )}

      {/* Accepted payment methods at the start of the order (§ 312j Abs. 1 BGB). */}
      {paymentMode === "stripe" ? (
        <p className="mt-3 text-xs text-muted">{t("payWith", { methods: paymentMethodsText(locale) })}</p>
      ) : null}
      {paymentMode === "dummy" ? <p className="mt-4 text-xs text-muted">{t("testphaseEsWirdNichts")}</p> : null}

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
        <Button variant="outline" onClick={onCloseAction} disabled={busy}>
          {t("abbrechen")}
        </Button>
        {props.kind === "theme" ? null : renderAction(ways[0])}
      </div>
      {props.kind === "theme" ? null : consentHint(ways[0], "mt-2 text-center text-xs text-muted sm:text-right")}
    </Modal>,
    themePortalTarget(),
  );
}
