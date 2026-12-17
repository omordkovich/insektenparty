"use client";

import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { formatDottedDate } from "@/lib/calendar";
import type { EventPlan } from "@/lib/event-plan";
import type { LifecycleStage } from "@/lib/event-lifecycle";
import { canCreateEvent, type UserEntitlements } from "@/lib/features";
import type { PaymentMode } from "@/lib/payments";
import { buildEventShareUrl } from "@/lib/share";
import type { StartIntent } from "@/lib/start-intent";
import { THEME_ASSETS, THEME_CLASS_NAMES, type ThemeKey } from "@/lib/theme-presets";
import { Button } from "./Button";
import { CreateEventButton } from "./CreateEventButton";
import { DeleteEventDialog } from "./DeleteEventDialog";
import { ShareButton } from "./ShareButtons";

type EventListItem = {
  id: string;
  slug: string;
  title: string;
  theme: ThemeKey;
  plan: EventPlan;
  /** Own logo of a paid event, shown round instead of the design's logo. */
  logoUrl: string | null;
  stage: LifecycleStage;
  /** YYYY-MM-DD: the day the event is deleted. */
  deletionDate: string;
};

type EventListProps = {
  initialEvents: EventListItem[];
  entitlements: UserEntitlements;
  paymentMode: PaymentMode;
  /** From the URL: open the create dialog with this design right away. */
  startIntent?: StartIntent | null;
};

export function EventList({ initialEvents, entitlements, paymentMode, startIntent = null }: EventListProps) {
  const t = useTranslations("home");
  const locale = useLocale();
  const [eventList, setEventList] = useState(initialEvents);
  // From the server's entitlements only: deleting an event gives nothing
  // back, so the list shrinking must not unlock the button.
  const limitReached = !canCreateEvent(entitlements);
  // The button is rendered in two places (empty list / list) and remounts
  // when the last event is deleted: the wish from the URL may open the
  // dialog only once.
  const [pendingStart, setPendingStart] = useState(startIntent);
  const createButton = (
    <CreateEventButton
      entitlements={entitlements}
      limitReached={limitReached}
      paymentMode={paymentMode}
      startIntent={pendingStart}
      onStartConsumedAction={() => setPendingStart(null)}
    />
  );
  const [deleteTarget, setDeleteTarget] = useState<EventListItem | null>(null);

  return (
    <>
      <section className="w-full">
        <div className="rounded-[2rem] border border-leaf/20 bg-[var(--surface)] p-5 shadow-(--shadow) sm:p-8">
          <h2 className="text-center font-display text-3xl text-leaf-dark sm:text-4xl">
            {t("myEvents")}
          </h2>

          {eventList.length === 0 ? (
            <div className="mt-8 text-center">
              <p className="text-lg text-muted">{t("noEvents")}</p>
              <p className="mt-1 text-xl font-bold text-leaf-dark">{t("getStarted")}</p>
              <div className="mt-6 flex justify-center">
                {createButton}
              </div>
            </div>
          ) : (
            <>
              <ul className="mt-8 space-y-3">
                {eventList.map((event) => (
                  <li
                    key={event.id}
                    className="relative isolate flex items-center gap-3 overflow-hidden rounded-2xl border border-leaf/15 px-4 py-3 shadow-(--shadow) transition-all duration-150 ease-out hover:scale-[1.01] hover:border-leaf/30 hover:shadow-lg hover:brightness-105 active:scale-[0.99] active:brightness-95 active:duration-75"
                  >
                    {/* In the event's design, like the design cards in the
                        event dialog (gradient, colours - no side graphic).
                        The theme class sits on the background and the link
                        only, so share/delete keep the site's colours. */}
                    <span
                      className={`${THEME_CLASS_NAMES[event.theme]} theme-card theme-card-bg absolute inset-0 -z-10`}
                      aria-hidden="true"
                    />
                    <Link
                      href={`/event/${event.slug}`}
                      className={`${THEME_CLASS_NAMES[event.theme]} theme-card flex min-w-0 flex-1 items-center gap-3 bg-transparent!`}
                    >
                      <Image
                        src={event.logoUrl ?? THEME_ASSETS[event.theme].logo}
                        alt=""
                        width={40}
                        height={40}
                        className={`h-10 w-10 shrink-0 ${event.logoUrl ? "rounded-full object-cover" : "object-contain"}`}
                      />
                      <span className="min-w-0 flex-1 text-center">
                        <span className="flex flex-col items-center gap-0.5 sm:flex-row sm:justify-center sm:gap-2">
                          <span className="max-w-full min-w-0 truncate font-display text-base font-semibold text-leaf-dark">
                            {event.title || t("untitledEvent")}
                          </span>
                          {event.plan === "free" ? (
                            <span className="shrink-0 rounded-full bg-leaf/10 px-2 py-0.5 text-xs font-bold text-leaf-dark">
                              {t("freeBadge")}
                            </span>
                          ) : null}
                        </span>
                        {event.stage !== "active" ? (
                          <span className="block text-sm text-muted">
                            {t("overDeletedOn", { date: formatDottedDate(event.deletionDate, locale) })}
                          </span>
                        ) : null}
                      </span>
                    </Link>
                    <div className="flex shrink-0 gap-2">
                      <ShareButton
                        url={buildEventShareUrl(event.slug)}
                        title={event.title || t("untitledEvent")}
                        size="iconSm"
                        className="bg-field"
                      />
                      <Button
                        variant="outline-danger"
                        size="iconSm"
                        aria-label={t("deleteEvent", { title: event.title || t("untitledEvent") })}
                        onClick={() => setDeleteTarget(event)}
                      >
                        <TrashIcon />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex justify-center">
                {createButton}
              </div>
            </>
          )}
        </div>
      </section>

      {deleteTarget ? (
        <DeleteEventDialog
          event={deleteTarget}
          onCloseAction={() => setDeleteTarget(null)}
          onDeletedAction={() =>
            setEventList((current) => current.filter((e) => e.id !== deleteTarget.id))
          }
        />
      ) : null}
    </>
  );
}

// Drawn like the event page footer's icons: across 3-21 of the 24-unit
// box, 2-unit strokes, round ends, 24 px in the compact buttons.
function TrashIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h18M9 6V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V6" />
      <path d="M5.5 6l1 13.6A1.5 1.5 0 0 0 8 21h8a1.5 1.5 0 0 0 1.5-1.4L18.5 6" />
      <path d="M10 10.5v6M14 10.5v6" />
    </svg>
  );
}
