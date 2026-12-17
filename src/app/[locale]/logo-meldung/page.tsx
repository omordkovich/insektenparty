import type { Metadata } from "next";
import Image from "next/image";
import { FeedbackPageShell } from "@/components/FeedbackPageShell";
import { LogoReportDecision } from "@/components/LogoReportDecision";
import { type LocaleParams, pageLocale } from "@/i18n/page-locale";
import { LOGO_REPORT_REASONS, type LogoReportReason, REPORT_TARGETS, type ReportTarget } from "@/lib/event-logo";
import { logoReasonLabel, reportTargetLabel } from "@/lib/logo-report-mails";
import { SITE_URL } from "@/lib/site";
import { getLogoReportState } from "@/services/logo-report-service";

export const dynamic = "force-dynamic";

// Only for info@gastzilla.de (German, fixed texts), never indexed.
export const metadata: Metadata = { title: "Meldung prüfen", robots: { index: false, follow: false } };

type LogoReportPageProps = LocaleParams & {
  searchParams: Promise<{ t?: string | string[] }>;
};

// Opened from the link in the report mail. Shows the report and asks once
// more: mail scanners open links, so only the buttons' POST changes anything.
export default async function LogoReportPage({ params, searchParams }: LogoReportPageProps) {
  await pageLocale(params);
  const { t: raw } = await searchParams;
  const token = typeof raw === "string" ? raw : undefined;
  const state = await getLogoReportState(token);

  if (state.kind !== "open" || !token) {
    return (
      <FeedbackPageShell title="Meldung prüfen">
        <p className="text-center">
          {state.kind === "decided"
            ? "Diese Meldung ist schon entschieden (oder das Event gibt es nicht mehr)."
            : "Dieser Link ist ungültig oder abgelaufen."}
        </p>
      </FeedbackPageShell>
    );
  }

  const { report, event } = state;
  const reason = (LOGO_REPORT_REASONS as readonly string[]).includes(report.reason)
    ? (report.reason as LogoReportReason)
    : "other";
  const target = (REPORT_TARGETS as readonly string[]).includes(report.target)
    ? (report.target as ReportTarget)
    : "other";

  return (
    <FeedbackPageShell title="Meldung prüfen">
      <div className="space-y-3">
        <p className="text-sm font-bold">Betroffen: {reportTargetLabel(target, "de")}</p>
        {target === "logo" &&
          (report.logoUrl && event?.logoUrl === report.logoUrl ? (
            <Image
              src={report.logoUrl}
              alt="Gemeldetes Bild"
              width={128}
              height={128}
              className="mx-auto h-32 w-32 rounded-full object-cover"
            />
          ) : (
            // Cloudinary serves the current image under the old URL, so a
            // replaced picture must not be shown as the reported one.
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-center text-sm">
              Das Bild wurde inzwischen ersetzt oder entfernt.
            </p>
          ))}
        <p className="text-sm text-muted">
          Event:{" "}
          {event ? (
            <a href={`${SITE_URL}/event/${event.slug}`} className="underline underline-offset-2">
              {event.title}
            </a>
          ) : (
            "(gibt es nicht mehr)"
          )}
        </p>
        <p className="text-sm text-muted">Grund: {logoReasonLabel(reason, "de")}</p>
        <blockquote className="whitespace-pre-wrap rounded-xl border-l-4 border-leaf bg-leaf/5 px-4 py-3">
          {report.details}
        </blockquote>
        <p className="text-sm text-muted">
          Melder: {report.reporterName} ({report.reporterEmail}) · Sprache: {report.locale}
        </p>
      </div>
      <div className="mt-6">
        <LogoReportDecision token={token} defaultReason={reason} target={target} />
      </div>
    </FeedbackPageShell>
  );
}
