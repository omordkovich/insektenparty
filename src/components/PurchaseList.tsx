"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { INTL_FORMAT_LOCALE, type Locale } from "@/i18n/config";
import { isWithdrawalReason, type WithdrawalReason } from "@/lib/checkout";
import { PURCHASE_PRODUCT_KEYS, purchaseStatusKey } from "@/lib/purchase-display";
import { formatPrice } from "@/lib/products";
import { themeLabel } from "@/lib/theme-presets";
// Type only: the service itself must not enter the client bundle.
import type { PurchaseItem } from "@/services/checkout-service";
import { Button } from "./Button";

type PurchaseListProps = {
  purchases: PurchaseItem[] | null; // null = still loading, or loading failed
  loadFailed: boolean;
  onChangeAction: (purchases: PurchaseItem[]) => void;
  onBackAction: () => void;
};

export function PurchaseList({ purchases, loadFailed, onChangeAction, onBackAction }: PurchaseListProps) {
  const t = useTranslations("auth");
  // Only one row at a time is in the confirm step.
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  return (
    <div className="mt-4 space-y-4">
      {purchases === null ? (
        // Opened straight from the mail link, before the list has arrived
        // (or when it could not be loaded).
        loadFailed ? (
          <p className="text-sm text-danger" role="alert">
            {t("purchasesLoadFailed")}
          </p>
        ) : (
          <p role="status">{t("purchasesLoading")}</p>
        )
      ) : purchases.length === 0 ? (
        <p>{t("noPurchases")}</p>
      ) : (
        <ul className="overflow-hidden rounded-2xl border border-leaf/20 bg-field">
          {purchases.map((purchase) => (
            <PurchaseRow
              key={purchase.id}
              purchase={purchase}
              confirming={confirmingId === purchase.id}
              onConfirmingChangeAction={(on) => setConfirmingId(on ? purchase.id : null)}
              onUpdatedAction={(updated) => {
                setConfirmingId(null);
                onChangeAction(purchases.map((p) => (p.id === updated.id ? updated : p)));
              }}
            />
          ))}
        </ul>
      )}

      <div className="flex sm:justify-end">
        <Button variant="outline" onClick={onBackAction} className="w-full sm:w-auto">
          {t("zuruck")}
        </Button>
      </div>
    </div>
  );
}

function PurchaseRow({
  purchase,
  confirming,
  onConfirmingChangeAction,
  onUpdatedAction,
}: {
  purchase: PurchaseItem;
  confirming: boolean;
  onConfirmingChangeAction: (on: boolean) => void;
  onUpdatedAction: (purchase: PurchaseItem) => void;
}) {
  const t = useTranslations("auth");
  const locale = useLocale() as Locale;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invoiceBusy, setInvoiceBusy] = useState(false);
  // The optional withdrawal reason ("" = none); reset whenever the confirm
  // step opens or is cancelled.
  const [reason, setReason] = useState<"" | WithdrawalReason>("");
  const reasonId = useId();
  const withdrawRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const focusStatus = useRef(false);

  // Focus follows the step: into the confirm buttons, back to the start
  // button after "Abbrechen" (the confirm buttons vanish otherwise).
  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
    else if (wasConfirming.current) withdrawRef.current?.focus();
    wasConfirming.current = confirming;
  }, [confirming]);

  // After a withdrawal the buttons are gone: focus moves to the new status.
  useEffect(() => {
    if (!focusStatus.current) return;
    focusStatus.current = false;
    statusRef.current?.focus();
  }, [purchase]);

  const dateFormat = new Intl.DateTimeFormat(INTL_FORMAT_LOCALE[locale], {
    dateStyle: "medium",
    timeZone: "Europe/Berlin",
  });
  const target =
    purchase.eventTitle ?? (purchase.theme ? themeLabel(purchase.theme, locale) : null);
  const statusKey = purchaseStatusKey(purchase);
  const status =
    statusKey === "purchaseStatusWithdrawn" && purchase.withdrawalRequestedAt
      ? t(statusKey, { date: dateFormat.format(new Date(purchase.withdrawalRequestedAt)) })
      : t(statusKey);

  async function handleWithdraw() {
    if (busy) return;

    setError(null);
    setBusy(true);
    try {
      const response = await fetch(`/api/purchases/${encodeURIComponent(purchase.id)}/withdraw`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason === "" ? null : reason }),
      });
      const data = (await response.json().catch(() => null)) as {
        purchase?: PurchaseItem;
        error?: string;
      } | null;
      if (!response.ok || !data?.purchase) {
        setError(data?.error ?? t("withdrawFailed"));
        return;
      }
      focusStatus.current = true;
      onUpdatedAction(data.purchase);
    } catch {
      setError(t("withdrawFailed"));
    } finally {
      setBusy(false);
    }
  }

  // The Stripe invoice page (PDF download there) in a new tab. The tab is
  // opened right on the click - one opened after the request would be
  // stopped by popup blockers - and gets the address once it is known.
  // Without "noopener" here (window.open then returns null), the opener is
  // cut by hand instead.
  async function handleInvoice() {
    if (invoiceBusy) return;

    setError(null);
    setInvoiceBusy(true);
    const invoiceWindow = window.open("", "_blank");
    if (invoiceWindow) invoiceWindow.opener = null;
    try {
      const response = await fetch(`/api/purchases/${encodeURIComponent(purchase.id)}/invoice`);
      const data = (await response.json().catch(() => null)) as { url?: string; error?: string } | null;
      const url = data?.url;
      if (!response.ok || !url || !url.startsWith("https://")) {
        invoiceWindow?.close();
        setError(data?.error ?? t("invoiceFailed"));
        return;
      }
      if (invoiceWindow) invoiceWindow.location.href = url;
      else window.open(url, "_blank", "noopener");
    } catch {
      invoiceWindow?.close();
      setError(t("invoiceFailed"));
    } finally {
      setInvoiceBusy(false);
    }
  }

  return (
    <li className="space-y-2 border-b border-leaf/15 px-4 py-3 last:border-b-0">
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-sm font-bold text-foreground/60">
          {dateFormat.format(new Date(purchase.paidAt))}
        </span>
        {purchase.amountCents !== null ? (
          <span className="shrink-0">{formatPrice(purchase.amountCents, locale)}</span>
        ) : null}
      </div>
      <p className="break-words">
        {t(PURCHASE_PRODUCT_KEYS[purchase.product])}
        {purchase.withNoBadge ? ` + ${t(PURCHASE_PRODUCT_KEYS.no_badge)}` : null}
        {target ? <span className="text-foreground/70">{` - ${target}`}</span> : null}
      </p>
      <p ref={statusRef} tabIndex={-1} className="text-sm text-foreground/60">
        {status}
      </p>

      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={handleInvoice} disabled={invoiceBusy}>
          {invoiceBusy ? t("invoiceOpening") : t("invoice")}
        </Button>
        {purchase.canWithdraw && !confirming ? (
          <Button
            ref={withdrawRef}
            variant="outline-danger"
            onClick={() => {
              setError(null);
              setReason("");
              onConfirmingChangeAction(true);
            }}
          >
            {t("withdrawContract")}
          </Button>
        ) : null}
      </div>

      {purchase.canWithdraw && confirming ? (
        <div className="space-y-3 rounded-xl border border-danger/30 p-3">
          <p>{t("withdrawConfirmText")}</p>
          <p className="text-sm text-muted">{t("withdrawHint")}</p>
          <div>
            <label htmlFor={reasonId} className="mb-1 block text-sm font-bold">
              {t("withdrawReasonLabel")}
            </label>
            <select
              id={reasonId}
              value={reason}
              disabled={busy}
              onChange={(event) => setReason(isWithdrawalReason(event.target.value) ? event.target.value : "")}
              className="w-full rounded-xl border border-leaf/25 bg-field px-3 py-3"
            >
              <option value="">{t("withdrawReasonNone")}</option>
              <option value="not_working">{t("withdrawReasonNotWorking")}</option>
              <option value="no_parental_consent">{t("withdrawReasonNoParentalConsent")}</option>
            </select>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              onClick={() => {
                setReason("");
                onConfirmingChangeAction(false);
              }}
              disabled={busy}
            >
              {t("abbrechen")}
            </Button>
            <Button ref={confirmRef} variant="danger" onClick={handleWithdraw} disabled={busy}>
              {busy ? t("withdrawing") : t("withdrawConfirm")}
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}
