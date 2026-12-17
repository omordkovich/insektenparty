"use client";

import { useState } from "react";
import {
  LOGO_REPORT_REASONS,
  type LogoReportReason,
  REMOVED_NOTE_MAX,
  REMOVED_NOTE_MIN,
  type ReportTarget,
} from "@/lib/event-logo";
import { Button } from "./Button";

type LogoReportDecisionProps = {
  token: string;
  defaultReason: LogoReportReason;
  target: ReportTarget;
};

// German only (admin page). Reason labels as in the mail to the host.
const REASON_LABELS: Record<LogoReportReason, string> = {
  illegal: "Rechtswidriger oder anstößiger Inhalt",
  copyright: "Verletzung des Urheberrechts",
  personal_rights: "Verletzung des Rechts am eigenen Bild",
  other: "Sonstiger Verstoß gegen die AGB",
};

const RESULTS: Record<string, string> = {
  removed: "Entfernt - das Bild ist gelöscht, der Gastgeber und der Melder sind informiert.",
  resolved: "Erledigt - Gastgeber und Melder sind informiert.",
  rejected: "Abgelehnt - der Melder ist informiert, der Inhalt bleibt.",
  stale: "Das Bild wurde inzwischen vom Gastgeber geändert oder entfernt. Es wurde nichts gelöscht, der Melder ist informiert.",
  already_decided: "Diese Meldung ist schon entschieden (oder das Event gibt es nicht mehr).",
};

const FAILURE = "Das hat nicht geklappt. Bitte später noch einmal versuchen.";

// The one step that changes something: a POST from a real button, so a mail
// scanner opening the link does nothing.
export function LogoReportDecision({ token, defaultReason, target }: LogoReportDecisionProps) {
  const [reason, setReason] = useState<LogoReportReason>(defaultReason);
  const [busy, setBusy] = useState<"remove" | "resolve" | "reject" | null>(null);
  // Only a logo is deleted by the system; any other content the admin removes
  // himself and then marks the report as done.
  const confirmAction = target === "logo" ? "remove" : "resolve";
  const [message, setMessage] = useState<string | null>(null);
  // "Was wurde entfernt?" - required for a non-logo removal (DSA Art. 17(3)).
  const [removedNote, setRemovedNote] = useState("");
  const noteOk = removedNote.trim().length >= REMOVED_NOTE_MIN;

  async function decide(action: "remove" | "resolve" | "reject") {
    setBusy(action);
    try {
      const response = await fetch("/api/logo-reports/moderate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          action === "reject"
            ? { token, action }
            : action === "resolve"
              ? { token, action, reason, removedNote: removedNote.trim() }
              : { token, action, reason },
        ),
      });
      const data = (await response.json().catch(() => null)) as { result?: string; error?: string } | null;
      setMessage(response.ok ? (RESULTS[data?.result ?? ""] ?? FAILURE) : (data?.error ?? FAILURE));
    } catch {
      setMessage(FAILURE);
    } finally {
      setBusy(null);
    }
  }

  if (message) {
    return (
      <p role="status" className="rounded-xl bg-leaf/10 px-3 py-2 text-center">
        {message}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="logo-report-reason" className="mb-1 block text-sm font-bold">
          Grund für die Entfernung (steht in der Mail an den Gastgeber)
        </label>
        <select
          id="logo-report-reason"
          value={reason}
          disabled={busy !== null}
          onChange={(event) => setReason(event.target.value as LogoReportReason)}
          className="w-full rounded-xl border border-leaf/30 bg-[var(--surface)] px-3 py-2 text-base focus:border-leaf focus:outline-none"
        >
          {LOGO_REPORT_REASONS.map((value) => (
            <option key={value} value={value}>
              {REASON_LABELS[value]}
            </option>
          ))}
        </select>
      </div>
      {target === "logo" ? null : (
        <>
          <div>
            <label htmlFor="logo-report-removed" className="mb-1 block text-sm font-bold">
              Was wurde entfernt? (steht in der Mail an den Gastgeber)
            </label>
            <textarea
              id="logo-report-removed"
              value={removedNote}
              rows={3}
              maxLength={REMOVED_NOTE_MAX}
              disabled={busy !== null}
              onChange={(event) => setRemovedNote(event.target.value)}
              className="w-full rounded-xl border border-leaf/30 bg-[var(--surface)] px-3 py-2 text-base focus:border-leaf focus:outline-none"
            />
          </div>
          <p className="text-sm text-muted">
            Erst den Inhalt selbst ändern oder entfernen (z. B. in Supabase), dann auf Erledigt klicken - der Gastgeber
            wird sofort informiert.
          </p>
        </>
      )}
      <Button
        type="button"
        size="lg"
        variant="danger"
        disabled={busy !== null || (target !== "logo" && !noteOk)}
        onClick={() => void decide(confirmAction)}
        className="w-full"
      >
        {busy === confirmAction
          ? "Wird ausgeführt …"
          : target === "logo"
            ? "Bild entfernen"
            : "Erledigt - Inhalt entfernt"}
      </Button>
      <Button
        type="button"
        size="lg"
        variant="outline"
        disabled={busy !== null}
        onClick={() => void decide("reject")}
        className="w-full"
      >
        {busy === "reject" ? "Wird ausgeführt …" : "Ablehnen"}
      </Button>
    </div>
  );
}
