"use client";

import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useId, useState } from "react";
import type { EventPlan } from "@/lib/event-plan";
import type { UserEntitlements } from "@/lib/features";
import { localizedPath } from "@/lib/page-metadata";
import type { PaymentMode } from "@/lib/payments";
import type { UnlockContext } from "@/lib/products";
import { isSiteThemeDark } from "@/lib/site-theme";
import { clearStartIntent, readStartIntent, startView, type StartIntent } from "@/lib/start-intent";
import type { ThemeKey } from "@/lib/theme-presets";
import { Button } from "./Button";
import { LockIcon } from "./EditIcons";

// Loaded on the first click, together with the form validation it uses.
const EventDialog = dynamic(() => import("./EventDialog").then((m) => m.EventDialog));
const UnlockDialog = dynamic(() => import("./UnlockDialog").then((m) => m.UnlockDialog));
const PlanChoiceDialog = dynamic(() => import("./PlanChoiceDialog").then((m) => m.PlanChoiceDialog));

type CreateEventButtonProps = {
  entitlements: UserEntitlements;
  /** No free event and no credit left: the button asks to unlock one first. */
  limitReached: boolean;
  paymentMode: PaymentMode;
  /** From the URL (?design=...): open the dialog with this design at once. */
  startIntent?: StartIntent | null;
  /** Called once the start wish has been used. */
  onStartConsumedAction?: () => void;
};

export function CreateEventButton({ entitlements, limitReached, paymentMode, startIntent = null, onStartConsumedAction }: CreateEventButtonProps) {
  const t = useTranslations("home");
  const locale = useLocale();
  // "choose": free or unlocked, before the form of a free event.
  const [view, setView] = useState<"choose" | "unlock" | "create" | null>(null);
  // A credit was just bought here: the new event is a paid one, even before
  // the refreshed entitlements arrive.
  const [creditBought, setCreditBought] = useState(false);
  // "Mit diesem Design starten" on a design page: the design to preselect
  // and whether a paid event was asked for.
  const [start, setStart] = useState<StartIntent | null>(null);
  // Design of the event a purchase creates without a wish from a design
  // page: white in light mode, black in dark mode (read when opening).
  const [siteDesign, setSiteDesign] = useState<ThemeKey>("weiss");
  // "Ohne GASTZILLA-Hinweis" ticked in the plan choice: bought along.
  const [buyNoBadge, setBuyNoBadge] = useState(false);
  const hintId = useId();
  const unlock: UnlockContext = { eventCredits: entitlements.eventCredits, paymentMode };
  // The free event goes first; after it only paid events (one credit each).
  const createPlan: EventPlan =
    creditBought || (start?.paid && entitlements.eventCredits > 0) || !entitlements.freeEventAvailable ? "paid" : "free";
  const locked = limitReached && !creditBought;
  // The free event is next and nothing is bought yet: compare first, and
  // offer an unlocked event instead.
  const offerChoice = createPlan === "free" && entitlements.eventCredits === 0;

  function openPurchase(noBadge = false) {
    setSiteDesign(isSiteThemeDark() ? "schwarz" : "weiss");
    setBuyNoBadge(noBadge);
    setView("unlock");
  }

  // Once on mount: the wish from the URL, or the one saved before a login
  // (which lands here without the URL parameters). Read in an effect -
  // localStorage does not exist during server rendering.
  useEffect(() => {
    const intent = startIntent ?? readStartIntent();
    clearStartIntent();
    if (!intent) return;
    onStartConsumedAction?.();
    // A reload or the back button must not open the dialog again.
    if (startIntent) window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off start from the URL/storage
    setStart(intent);
    // "Ohne GASTZILLA-Hinweis" ticked on the design page: preset here.
    setBuyNoBadge(intent.noBadge === true);
    setView(startView(intent, entitlements, false) === "create" ? "create" : "unlock");
    // Only the wish present when the page loaded counts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function close() {
    setView(null);
    setStart(null);
  }

  return (
    <>
      {locked ? (
        <div className="flex flex-col items-center gap-2">
          <Button
            variant="primary"
            size="lg"
            aria-describedby={hintId}
            className="gap-2"
            onClick={() => openPurchase()}
          >
            <LockIcon />
            {t("createEvent")}
          </Button>
          <p id={hintId} className="text-sm text-muted">
            {t("freeEventUsed")}
          </p>
        </div>
      ) : (
        <Button variant="primary" size="lg" onClick={() => setView(offerChoice ? "choose" : "create")}>
          {t("createEventPlus")}
        </Button>
      )}
      {view === "choose" ? (
        <PlanChoiceDialog
          onStartFreeAction={() => setView("create")}
          onBuyAction={openPurchase}
          onCloseAction={close}
          offerNoBadge={paymentMode === "stripe"}
        />
      ) : null}
      {view === "unlock" ? (
        <UnlockDialog
          kind="credit"
          // Stripe: nothing is asked before buying - the event is created
          // with the payment, in the design asked for on a design page or
          // the one matching the site mode. The start page then goes to it.
          // Dummy purchases: a credit, then the create dialog (below).
          theme={start?.theme ?? siteDesign}
          insteadOfFree={createPlan === "free"}
          noBadge={buyNoBadge}
          eventCredits={unlock.eventCredits}
          paymentMode={unlock.paymentMode}
          returnPath={localizedPath("/", locale)}
          onCloseAction={close}
          onUnlockedAction={() => {
            setCreditBought(true);
            setView("create");
          }}
        />
      ) : null}
      {view === "create" ? (
        <EventDialog
          mode="create"
          createPlan={createPlan}
          unlockedThemes={entitlements.unlockedThemes}
          initialTheme={start?.theme}
          unlock={unlock}
          onCloseAction={close}
        />
      ) : null}
    </>
  );
}
