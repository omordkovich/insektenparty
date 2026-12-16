import { notFound, permanentRedirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { CheckoutNotice } from "@/components/CheckoutNotice";
import { DatePollSection } from "@/components/DatePollSection";
import { DateUnknownNotice } from "@/components/DateUnknownNotice";
import { EventExpiredPage } from "@/components/EventExpiredPage";
import { EventLockedPage } from "@/components/EventLockedPage";
import { EventOverNotice } from "@/components/EventOverNotice";
import { Footer } from "@/components/Footer";
import { GuestSection } from "@/components/GuestSection";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { ParallaxSideGraphics } from "@/components/ParallaxSideGraphics";
import { getRequestUserId } from "@/lib/supabase/request-auth";
import { completeCheckoutReturn, type CheckoutReturn } from "@/services/checkout-service";
import { getEventView } from "@/services/event-view-service";

type EventPageProps = {
  params: Promise<{ slug: string }>;
  // Back from Stripe: the checkout session id or "abgebrochen"; "neu" = the
  // event was just created by a "Weiteres Event" purchase (via the start page).
  searchParams: Promise<{ kauf?: string | string[] }>;
};

// What a viewer may see is decided in getEventView - the mobile app gets the
// same data as JSON (GET /api/events/by-slug/[slug]).
export default async function EventPage({ params, searchParams }: EventPageProps) {
  const { slug } = await params;
  const { kauf } = await searchParams;

  // Back from Stripe: fulfil first, so the view below already includes the
  // purchase (plan, badge, designs). A failure only costs the notice.
  let checkoutResult: CheckoutReturn | null = null;
  if (typeof kauf === "string") {
    try {
      const userId = await getRequestUserId();
      if (userId) checkoutResult = await completeCheckoutReturn(kauf, userId);
    } catch (error) {
      console.error("Checkout return failed:", error);
    }
  }

  const view = await getEventView(slug);

  if (view.status === "notFound") {
    notFound();
  }
  // Opened with an old address (event renamed since): go to the current one.
  if (view.status === "moved") {
    permanentRedirect(`/event/${view.slug}`);
  }
  // The event page always speaks the event's language (see layout.tsx).
  setRequestLocale(view.locale);

  if (view.status === "expired") {
    return <EventExpiredPage />;
  }
  if (view.status === "locked") {
    return <EventLockedPage eventId={view.eventId} title={view.title} />;
  }

  const { config, eventId, isOwner, readOnly, unlock } = view;

  return (
    <div className="relative flex min-h-dvh flex-col" style={{ isolation: "isolate" }}>
      <Header
        config={config}
        logoHref={isOwner ? "/" : `/event/${slug}/info`}
        readOnly={readOnly}
        themeEdit={
          unlock
            ? {
                eventId,
                theme: view.theme,
                unlockedThemes: view.unlockedThemes,
                accessPassword: view.accessPassword,
                maxGuests: view.maxGuests,
                guestCheckboxes: view.guestCheckboxes,
                language: view.locale,
                badgeHidden: view.badgeHidden,
                unlock,
              }
            : undefined
        }
      />
      <main>
        {checkoutResult ? <CheckoutNotice result={checkoutResult} className="page-shell pt-2" /> : null}
        {kauf === "neu" && isOwner ? <CheckoutNotice result={{ status: "created" }} className="page-shell pt-2" /> : null}
        {view.overNotice ? <EventOverNotice {...view.overNotice} /> : null}
        <Hero
          config={config}
          eventId={eventId}
          isOwner={isOwner}
          dateSettings={view.dateSettings}
          announcement={view.announcement}
          unlock={unlock}
          readOnly={readOnly}
        />
        {view.dateMode === "fixed" ? (
          <GuestSection
            apiBasePath={`/api/events/${eventId}/guests`}
            initialGuests={view.guests}
            // The guest form starts with the event's start time.
            defaultArrivalTime={config.eventStartTime ?? config.defaultArrivalTime}
            isOwner={isOwner}
            maxGuests={view.maxGuests}
            guestCheckboxes={view.guestCheckboxes}
            readOnly={readOnly}
          />
        ) : view.dateMode === "poll" ? (
          <DatePollSection
            eventId={eventId}
            isOwner={isOwner}
            announcement={view.announcement}
            readOnly={readOnly}
          />
        ) : (
          <DateUnknownNotice />
        )}
      </main>
      <Footer
        config={config}
        eventId={eventId}
        slug={slug}
        isOwner={isOwner}
        accessPassword={view.accessPassword}
        badgeHidden={view.badgeHidden}
        removeBadge={view.canRemoveBadge ? unlock : null}
        readOnly={readOnly}
      />

      <ParallaxSideGraphics
        leftSrc={config.assets.plantsLeft}
        rightSrc={config.assets.plantsRight}
      />
    </div>
  );
}
