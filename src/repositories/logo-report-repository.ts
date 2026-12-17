import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import type { ReportTarget } from "@/lib/event-logo";
import { logoReports, type LogoReportRecord } from "@/db/schema";

export type NewLogoReport = {
  eventId: string;
  target: ReportTarget;
  logoUrl: string | null;
  reason: string;
  details: string;
  reporterName: string;
  reporterEmail: string;
  locale: string;
};

// Postgres "unique_violation" - drizzle wraps the driver error in `cause`.
function isUniqueViolation(error: unknown): boolean {
  const codeOf = (value: unknown) =>
    typeof value === "object" && value !== null && "code" in value ? value.code : undefined;
  const cause = typeof error === "object" && error !== null && "cause" in error ? error.cause : undefined;
  return codeOf(error) === "23505" || codeOf(cause) === "23505";
}

// "duplicate": this e-mail address already has an open report for the event and target
// (partial unique index logo_reports_open_unique).
export async function insertLogoReport(report: NewLogoReport): Promise<LogoReportRecord | "duplicate"> {
  try {
    const [row] = await getDb().insert(logoReports).values(report).returning();
    return row;
  } catch (error) {
    if (isUniqueViolation(error)) return "duplicate";
    throw error;
  }
}

export async function getLogoReport(id: string): Promise<LogoReportRecord | undefined> {
  const [row] = await getDb().select().from(logoReports).where(eq(logoReports.id, id));
  return row;
}

// True when the report went from `from` (default open) to this decision;
// false when somebody decided it first (double click, two admins). Claim
// first: the caller only acts when this returns true.
export async function closeLogoReport(
  id: string,
  status: "removed" | "rejected",
  from: "open" | "removed" = "open",
): Promise<boolean> {
  const rows = await getDb()
    .update(logoReports)
    .set({ status, decidedAt: new Date() })
    .where(and(eq(logoReports.id, id), eq(logoReports.status, from)))
    .returning({ id: logoReports.id });
  return rows.length > 0;
}

// Closes every still open report about the very same image as removed and
// returns them (the reporters get the result mail, DSA Art. 16(5)).
export async function closeOpenLogoReportsForImage(
  eventId: string,
  logoUrl: string,
): Promise<LogoReportRecord[]> {
  return getDb()
    .update(logoReports)
    .set({ status: "removed", decidedAt: new Date() })
    .where(
      and(eq(logoReports.eventId, eventId), eq(logoReports.logoUrl, logoUrl), eq(logoReports.status, "open")),
    )
    .returning();
}
