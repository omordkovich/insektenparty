"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { withoutCheckoutParam } from "@/lib/checkout";
import { checkoutNoticeKey } from "@/lib/purchase-display";
import type { CheckoutReturn } from "@/services/checkout-service";
import { CloseIcon } from "./EditIcons";

type CheckoutNoticeProps = {
  /** "created": the event page of a "Weiteres Event" just created with the
   *  payment (?kauf=neu). */
  result: CheckoutReturn | { status: "created" };
  /** Wrapper classes: width and spacing of the page it sits on. */
  className?: string;
};

// Banner after coming back from Stripe (?kauf=...): paid (unlocked, a
// credit instead, without effect, or a further event still being created),
// the new event created, still being confirmed, or cancelled
// (checkoutNoticeKey).
// The page has already fulfilled the purchase on the server. Only the `kauf` parameter leaves the address (a reload must
// not show the banner again); ?design=&event= stay for the create dialog.
export function CheckoutNotice({ result, className }: CheckoutNoticeProps) {
  const t = useTranslations("checkout");
  const [open, setOpen] = useState(true);

  useEffect(() => {
    const { pathname, search, hash } = window.location;
    const next = withoutCheckoutParam(pathname, search) + hash;
    // Keeps the router's history state (like AccountButton).
    if (next !== pathname + search + hash) window.history.replaceState(window.history.state, "", next);
  }, []);

  if (!open) return null;

  const key = checkoutNoticeKey(result);
  // "paid" only comes with a paid result, which names its product.
  const product = result.status === "paid" ? t(`products.${result.product}`) : "";
  const text = key === "paid" ? t("paid", { product }) : t(key);

  return (
    <div className={className}>
      <div
        role="status"
        className="relative rounded-2xl border border-leaf/20 bg-[var(--surface)] px-10 py-3 text-center font-semibold text-leaf-dark shadow-(--shadow)"
      >
        <p>{text}</p>
        <button
          type="button"
          aria-label={t("dismiss")}
          title={t("dismiss")}
          onClick={() => setOpen(false)}
          className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-leaf-dark transition hover:bg-leaf/10"
        >
          <CloseIcon />
        </button>
      </div>
    </div>
  );
}
