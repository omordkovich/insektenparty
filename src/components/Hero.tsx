import { AddToCalendarLink } from "@/components/AddToCalendarLink";
import { useTranslations } from "next-intl";
import { DateEditButton } from "@/components/DateEditButton";
import { EditableField } from "@/components/EditableField";
import { buildCalendarLink, buildGoogleCalendarLink, buildMapsLink } from "@/lib/calendar";
import type { DateSettings } from "@/lib/date-poll-form";
import type { EventConfig } from "@/lib/event-config";
import { detailsCssVars, type EventStyle } from "@/lib/event-style";
import type { InvitationBase } from "@/lib/invitation-text";
import type { UnlockContext } from "@/lib/products";

type HeroProps = {
  config: EventConfig;
  eventId: string;
  isOwner: boolean;
  /** Owner only: shows the pencil at the date that opens the "Termin" window. */
  dateSettings?: DateSettings | null;
  /** Owner only: for the message to the guests after fixing a poll date. */
  announcement?: InvitationBase | null;
  /** Owner only: for unlocking the locked date modes of a free event. */
  unlock?: UnlockContext | null;
  /** The event is over: no pencils, whatever `isOwner` says. */
  readOnly?: boolean;
  /** "Schriften & Farben": the details color for the line above the title and date, time, place. */
  eventStyle?: EventStyle;
};

export function Hero({
  config,
  eventId,
  isOwner,
  dateSettings,
  announcement,
  unlock,
  readOnly = false,
  eventStyle = {},
}: HeroProps) {
  const t = useTranslations("event");
  const canEdit = isOwner && !readOnly;
  const dateFixed = config.dateMode === "fixed";
  const hasEventDateTime =
    dateFixed && !!config.eventDate && !!config.eventStartTime && !!config.eventEndTime;

  const calendarParams = hasEventDateTime
    ? {
        title: config.title,
        description: config.greeting,
        location: config.locationLabel,
        date: config.eventDate as string,
        endDate: config.eventEndDate,
        startTime: config.eventStartTime as string,
        endTime: config.eventEndTime as string,
      }
    : null;
  const icsLink = calendarParams ? buildCalendarLink(calendarParams) : null;
  const googleCalendarLink = calendarParams
    ? buildGoogleCalendarLink(calendarParams)
    : null;

  // [data-event-details]: own font (globals.css) and color (inline) from
  // "Schriften & Farben"; StyleDialog's live preview updates the same elements.
  const details = { "data-event-details": "", style: detailsCssVars(eventStyle) as React.CSSProperties };

  return (
    <section className="page-shell relative py-6">
      <div className="animate-fade-up rounded-[2rem] border border-leaf/20 bg-[var(--surface)] p-5 text-center shadow-(--shadow) sm:p-8">
        <p {...details} className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-honey-dark">
          <EditableField
            eventId={eventId}
            fieldKey="kicker"
            value={config.kicker}
            placeholder={t("uberschrift")}
            isOwner={canEdit}
            ariaLabel={t("uberschriftBearbeiten")}
            className="text-sm font-semibold uppercase tracking-[0.2em] text-honey-dark"
          />
        </p>
        <h1 className="font-display text-[calc(clamp(1.5rem,9vw,3rem)*var(--heading-scale,1))] leading-none hyphens-auto text-leaf-dark sm:text-6xl md:text-7xl">
          <EditableField
            eventId={eventId}
            fieldKey="title"
            value={config.title}
            placeholder={t("titlePlaceholder")}
            isOwner={canEdit}
            ariaLabel={t("titleEdit")}
            editHint={t("mitDemTitelAndert")}
            className="font-display text-[calc(clamp(1.5rem,9vw,3rem)*var(--heading-scale,1))] leading-none hyphens-auto text-leaf-dark sm:text-6xl md:text-7xl"
          />
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-muted sm:text-xl">
          <EditableField
            eventId={eventId}
            fieldKey="greeting"
            value={config.greeting}
            placeholder={t("begrussungstextFurDeineGaste")}
            isOwner={canEdit}
            as="textarea"
            ariaLabel={t("begrussungstextBearbeiten")}
            className="text-lg text-muted sm:text-xl"
          />
        </p>

        <dl {...details} className="mx-auto mt-8 grid max-w-xl gap-3 text-left sm:grid-cols-3 sm:text-center">
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-leaf">{t("datum")}</dt>
            <dd className="mt-1 font-semibold">
              {/* Date and time are set in the owner's t("termin") window. */}
              <span className="inline-flex items-center gap-2">
                {dateFixed && config.dateLabel ? (
                  icsLink && googleCalendarLink ? (
                    <AddToCalendarLink
                      icsHref={icsLink}
                      googleHref={googleCalendarLink}
                      className="underline decoration-leaf/40 underline-offset-4 hover:text-leaf-dark"
                    >
                      {config.dateLabel}
                    </AddToCalendarLink>
                  ) : (
                    config.dateLabel
                  )
                ) : dateFixed ? (
                  dateSettings && !readOnly ? <span className="opacity-40">{t("datumFestlegen")}</span> : null
                ) : (
                  <span className="text-muted">
                    {config.dateMode === "poll" ? t("beingVoted") : t("terminFolgt")}
                  </span>
                )}
                {dateSettings && announcement && unlock && !readOnly ? (
                  <DateEditButton
                    eventId={eventId}
                    dateSettings={dateSettings}
                    announcement={announcement}
                    unlock={unlock}
                  />
                ) : null}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-leaf">{t("uhrzeit")}</dt>
            <dd className="mt-1 font-semibold">
              {dateFixed ? config.timeLabel : <span className="text-muted">-</span>}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-leaf">{t("ort")}</dt>
            <dd className="mt-1 font-semibold">
              <EditableField
                eventId={eventId}
                fieldKey="locationLabel"
                value={config.locationLabel}
                placeholder={t("adresseOderOrtDes")}
                isOwner={canEdit}
                ariaLabel={t("ortBearbeiten")}
                className="font-semibold"
                link={{ href: buildMapsLink(config.locationLabel), external: true }}
              />
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
