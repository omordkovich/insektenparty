"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";
import { createPortal } from "react-dom";
import type { Locale } from "@/i18n/config";
import { DATE_WINDOW_MONTHS } from "@/lib/event-plan";
import { PRODUCTS, formatPrice, vatNoteKey } from "@/lib/products";
import { Button } from "./Button";
import { Modal } from "./Modal";
import { themePortalTarget } from "./themePortalTarget";

type PlanChoiceDialogProps = {
  /** "Kostenlos starten": on to the create form with a free event. */
  onStartFreeAction: () => void;
  /** "Für 2,99 € freischalten": on to the purchase (UnlockDialog), with
   *  "Ohne GASTZILLA-Hinweis" ticked or not. */
  onBuyAction: (noBadge: boolean) => void;
  onCloseAction: () => void;
  /** Stripe: "Ohne GASTZILLA-Hinweis" can be ticked for the purchase. */
  offerNoBadge: boolean;
};

type Cell = boolean | string;

// Shown before the create form while the account's free event is still
// unused: what the free event leaves out, next to an unlocked one, and the
// choice to buy one instead. Buying keeps the free event for later.
export function PlanChoiceDialog({ onStartFreeAction, onBuyAction, onCloseAction, offerNoBadge }: PlanChoiceDialogProps) {
  const t = useTranslations("planChoice");
  const tDialog = useTranslations("eventDialog");
  const locale = useLocale() as Locale;
  const titleId = useId();
  const descriptionId = useId();
  const noBadgeId = useId();
  const noBadgeHintId = useId();
  const [noBadge, setNoBadge] = useState(false);
  const price = formatPrice(PRODUCTS.paid_event.priceCents, locale);
  // The buy button shows the live total with the add-on ticked.
  const buyPrice = formatPrice(
    PRODUCTS.paid_event.priceCents + (offerNoBadge && noBadge ? PRODUCTS.no_badge.priceCents : 0),
    locale,
  );

  const rows: { label: string; free: Cell; paid: Cell }[] = [
    { label: t("rowBasics"), free: true, paid: true },
    { label: t("rowColorDesigns"), free: true, paid: true },
    { label: t("rowPremiumDesigns"), free: false, paid: true },
    { label: t("rowPoll"), free: false, paid: true },
    { label: t("rowOpenDate"), free: false, paid: true },
    {
      label: t("rowDateWindow"),
      free: t("dateWindowValue", { months: DATE_WINDOW_MONTHS.free }),
      paid: t("dateWindowValue", { months: DATE_WINDOW_MONTHS.paid }),
    },
  ];

  function renderCell(cell: Cell) {
    if (typeof cell === "string") return <span className="text-sm font-semibold">{cell}</span>;
    return cell ? (
      <span className="text-leaf">
        <MarkIcon kind="yes" />
        <span className="sr-only">{t("included")}</span>
      </span>
    ) : (
      <span className="text-muted">
        <MarkIcon kind="no" />
        <span className="sr-only">{t("notIncluded")}</span>
      </span>
    );
  }

  return createPortal(
    <Modal titleId={titleId} descriptionId={descriptionId} onCloseAction={onCloseAction}>
      <h2 id={titleId} className="pr-8 font-display text-2xl text-leaf-dark">
        {t("title")}
      </h2>
      <p id={descriptionId} className="mt-2 text-sm text-muted">
        {t("intro")}
      </p>

      <table className="mt-4 w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-leaf/20">
            <th scope="col" className="py-2 pr-2">
              <span className="sr-only">{t("colFeature")}</span>
            </th>
            <th scope="col" className="w-20 px-1 py-2 text-center text-xs font-bold text-leaf-dark sm:w-24 sm:text-sm">
              {t("colFree")}
            </th>
            <th scope="col" className="w-20 px-1 py-2 text-center text-xs font-bold text-leaf-dark sm:w-28 sm:text-sm">
              {t("colPaid")}
              <span className="block text-xs font-normal text-muted">{price}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-b border-leaf/10 last:border-0">
              <th scope="row" className="py-2 pr-2 font-normal">
                {row.label}
              </th>
              <td className="px-1 py-2 text-center">{renderCell(row.free)}</td>
              <td className="px-1 py-2 text-center">{renderCell(row.paid)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="mt-3 text-xs text-muted">{tDialog(vatNoteKey())}</p>
      <p className="mt-1 text-sm text-muted">{t("freeKept")}</p>

      {offerNoBadge ? (
        <div className="mt-4 flex items-start gap-2 rounded-2xl border border-leaf/20 p-3 text-sm">
          <input
            id={noBadgeId}
            type="checkbox"
            checked={noBadge}
            onChange={(event) => setNoBadge(event.target.checked)}
            aria-describedby={noBadgeHintId}
            className="mt-0.5 h-5 w-5 shrink-0 rounded border-leaf/40"
          />
          <div>
            <label htmlFor={noBadgeId} className="font-semibold">
              {t("noBadgeOption", { price: formatPrice(PRODUCTS.no_badge.priceCents, locale) })}
            </label>
            <p id={noBadgeHintId} className="text-xs text-muted">
              {t("noBadgeHint")}
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onStartFreeAction}>
          {t("startFree")}
        </Button>
        <Button variant="primary" onClick={() => onBuyAction(offerNoBadge && noBadge)}>
          {t("buyPaid", { price: buyPrice })}
        </Button>
      </div>
    </Modal>,
    themePortalTarget(),
  );
}

function MarkIcon({ kind }: { kind: "yes" | "no" }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="mx-auto block">
      {kind === "yes" ? (
        <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M7 12h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}
