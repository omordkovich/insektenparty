import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { eventLocale } from "@/i18n/request-locale";
import { EventExpiredPage } from "@/components/EventExpiredPage";
import { LogoReportDialog } from "@/components/LogoReportDialog";
import { SiteHeader } from "@/components/SiteHeader";
import { formatCreatedDate } from "@/lib/calendar";
import { displayedLogoUrl } from "@/lib/event-logo";
import { getEventByAddress } from "@/repositories/event-repository";
import { getUserDisplayName } from "@/repositories/user-repository";
import { getViewerAccess } from "@/services/event-access-service";
import { getEventLifecycle } from "@/services/event-lifecycle-service";
import { getAccountReporter } from "@/services/logo-report-service";

type EventInfoPageProps = {
  params: Promise<{ slug: string }>;
};

export default async function EventInfoPage({ params }: EventInfoPageProps) {
  const { slug } = await params;
  const event = await getEventByAddress(slug);

  if (!event) {
    notFound();
  }
  if (event.slug !== slug) {
    permanentRedirect(`/event/${event.slug}/info`);
  }
  const locale = eventLocale(event);
  setRequestLocale(locale);

  // Like the event page: long past, only the owner still gets in.
  const [{ userId, isOwner }, lifecycle] = await Promise.all([getViewerAccess(event), getEventLifecycle(event.id)]);
  if (lifecycle?.stage === "expired" && !isOwner) {
    return <EventExpiredPage />;
  }

  const t = await getTranslations("event");
  const ownerName = event.ownerId ? await getUserDisplayName(event.ownerId) : null;
  // "Verstoß melden" (DSA notice) lives here: only for guests, always. The logo
  // is reportable only while the event shows the host's own logo (as on the
  // event page).
  const reportableLogo = isOwner ? null : displayedLogoUrl(event);
  // Signed in: the report goes out under the account's name and e-mail, without
  // reCAPTCHA (see submitLogoReport).
  const reporter = userId && !isOwner ? await getAccountReporter(userId) : null;

  return (
    <>
      <SiteHeader languageSwitcher={false} />
      <main className="flex min-h-full flex-col items-center justify-center px-6 py-16 text-center">
        <p className="max-w-md text-lg text-muted">
          {t.rich("infoCreated", {
            name: ownerName ?? t("infoSomeone"),
            date: formatCreatedDate(event.createdAt, locale),
            b: (chunks) => <span className="font-bold text-leaf-dark">{chunks}</span>,
            nowrap: (chunks) => <span className="whitespace-nowrap font-bold text-leaf-dark">{chunks}</span>,
          })}
        </p>
        <Link
          href={`/event/${slug}`}
          className="mt-6 inline-flex min-h-12 items-center justify-center rounded-2xl bg-button-primary px-6 text-base font-bold text-button-primary-text transition hover:brightness-90"
        >
          {t("backToEvent")}
        </Link>
        {!isOwner ? (
          <div className="mt-3">
            <LogoReportDialog eventId={event.id} logoUrl={reportableLogo} reporter={reporter} />
          </div>
        ) : null}
      </main>
    </>
  );
}
