"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useId, useState, type FormEvent } from "react";
import type { ErrorMessage } from "@/i18n/errors";
import {
  LOGO_REPORT_DETAILS_MAX,
  LOGO_REPORT_DETAILS_MIN,
  LOGO_REPORT_REASONS,
  REPORT_TARGETS,
  type LogoReportReason,
  type ReportTarget,
} from "@/lib/event-logo";
import { validateLogoReport } from "@/lib/validation";
import { Button } from "./Button";
import { Modal } from "./Modal";
import { RecaptchaCheckbox } from "./RecaptchaCheckbox";
import { useErrorText } from "./useErrorText";

const REASON_LABEL_KEYS = {
  illegal: "reasonIllegal",
  copyright: "reasonCopyright",
  personal_rights: "reasonPersonalRights",
  other: "reasonOther",
} as const satisfies Record<LogoReportReason, string>;

const TARGET_LABEL_KEYS = {
  logo: "targetLogo",
  texts: "targetTexts",
  guests: "targetGuests",
  other: "targetOther",
} as const satisfies Record<ReportTarget, string>;

const inputClass =
  "w-full rounded-xl border border-leaf/30 bg-[var(--surface)] px-3 py-2 text-base focus:border-leaf focus:outline-none";

// "Verstoß melden" on the event info page (DSA notice): a button styled like
// "Zurück zum Event" that opens the form. No login needed: visitors fill in
// name and e-mail and pass a reCAPTCHA (the endpoint mails the address typed
// in). A signed-in `reporter` reports under the account's name and e-mail, so
// both fields and the reCAPTCHA are left out. The server checks everything
// again. "The logo" is offered only while the event shows a custom logo
// (`logoUrl`), with the logo itself shown above that option.
export function LogoReportDialog({
  eventId,
  logoUrl,
  reporter,
}: {
  eventId: string;
  logoUrl: string | null;
  reporter: { name: string; email: string } | null;
}) {
  const t = useTranslations("logoReport");
  const tCommon = useTranslations("common");
  const tEvent = useTranslations("eventDialog");
  const tGuest = useTranslations("guestForm");
  const errorText = useErrorText();
  const titleId = useId();
  const detailsId = useId();
  const nameId = useId();
  const emailId = useId();

  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<ReportTarget | "">("");
  const [reason, setReason] = useState<LogoReportReason | "">("");
  const [details, setDetails] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [goodFaith, setGoodFaith] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null);
  const [recaptchaReset, setRecaptchaReset] = useState(0);
  const [error, setError] = useState<string | null>(null);

  function close() {
    if (sending) return;
    // After a sent report the next opening starts with an empty form, so a
    // second target can be reported without reloading the page.
    if (sent) {
      setSent(false);
      setTarget("");
      setReason("");
      setDetails("");
      setName("");
      setEmail("");
      setGoodFaith(false);
    }
    // The widget mounts fresh on the next opening: an old token must not
    // survive it (Google tokens expire and are single-use).
    setRecaptchaToken(null);
    setOpen(false);
    setError(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending) return;
    const fields = reporter
      ? { target, reason, details, name: reporter.name, email: reporter.email, goodFaith }
      : { target, reason, details, name, email, goodFaith };
    const checked = validateLogoReport(fields);
    if (!checked.ok) {
      setError(errorText(checked.error as ErrorMessage));
      return;
    }
    if (!reporter && !recaptchaToken) {
      setError(tGuest("bitteBestatigeDassDu"));
      return;
    }
    setSending(true);
    setError(null);
    try {
      const response = await fetch(`/api/events/${eventId}/logo/report`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(reporter ? fields : { ...fields, recaptchaToken }),
      });
      if (response.ok) {
        setSent(true);
        return;
      }
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(data?.error ?? errorText({ key: "logoReportFailed" }));
      setRecaptchaReset((value) => value + 1);
    } catch {
      setError(errorText({ key: "logoReportFailed" }));
      setRecaptchaReset((value) => value + 1);
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        // Same look as the "Zurück zum Event" link on the info page.
        className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-button-primary px-6 text-base font-bold text-button-primary-text transition hover:brightness-90"
      >
        {t("trigger")}
      </button>
      {open ? (
        <Modal titleId={titleId} onCloseAction={close} closeDisabled={sending}>
          {sent ? (
            <div className="space-y-4">
              <h2 id={titleId} className="pr-8 font-display text-2xl text-leaf-dark">
                {t("thanksTitle")}
              </h2>
              <p className="text-sm text-ink">{t("thanksText")}</p>
              <div className="flex justify-end border-t border-leaf/15 pt-4">
                <Button variant="primary" onClick={close}>
                  {tCommon("close")}
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-4 text-left">
              <h2 id={titleId} className="pr-8 font-display text-2xl text-leaf-dark">
                {t("title")}
              </h2>
              <p className="text-sm text-ink">{t("intro")}</p>

              <fieldset disabled={sending} className="space-y-2">
                <legend className="mb-1 text-sm font-bold">{t("targetLabel")}</legend>
                {REPORT_TARGETS.filter((value) => value !== "logo" || logoUrl !== null).map((value) => (
                  <div key={value}>
                    {value === "logo" && logoUrl ? (
                      <Image
                        src={logoUrl}
                        alt={t(TARGET_LABEL_KEYS.logo)}
                        width={64}
                        height={64}
                        className="mb-2 h-16 w-16 rounded-full object-cover"
                      />
                    ) : null}
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name="logo-report-target"
                        value={value}
                        checked={target === value}
                        onChange={() => setTarget(value)}
                        className="h-5 w-5 shrink-0"
                      />
                      <span>{t(TARGET_LABEL_KEYS[value])}</span>
                    </label>
                  </div>
                ))}
              </fieldset>

              <fieldset disabled={sending} className="space-y-2">
                <legend className="mb-1 text-sm font-bold">{t("reasonLabel")}</legend>
                {LOGO_REPORT_REASONS.map((value) => (
                  <label key={value} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="logo-report-reason"
                      value={value}
                      checked={reason === value}
                      onChange={() => setReason(value)}
                      className="h-5 w-5 shrink-0"
                    />
                    <span>{t(REASON_LABEL_KEYS[value])}</span>
                  </label>
                ))}
              </fieldset>

              <div>
                <label htmlFor={detailsId} className="mb-1 block text-sm font-bold">
                  {t("detailsLabel")}{" "}
                  <span className="font-normal text-muted">({t("detailsHint", { min: LOGO_REPORT_DETAILS_MIN })})</span>
                </label>
                <textarea
                  id={detailsId}
                  value={details}
                  onChange={(event) => setDetails(event.target.value)}
                  maxLength={LOGO_REPORT_DETAILS_MAX}
                  rows={4}
                  disabled={sending}
                  className={inputClass}
                />
              </div>

              {reporter ? (
                <div>
                  <p className="text-sm text-ink">
                    {t("signedInAs", { name: reporter.name, email: reporter.email })}
                  </p>
                  <p className="mt-1 text-xs text-muted">{t("contactHint")}</p>
                </div>
              ) : (
                <>
                  <div>
                    <label htmlFor={nameId} className="mb-1 block text-sm font-bold">
                      {t("nameLabel")}
                    </label>
                    <input
                      id={nameId}
                      type="text"
                      autoComplete="name"
                      value={name}
                      maxLength={100}
                      disabled={sending}
                      onChange={(event) => setName(event.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor={emailId} className="mb-1 block text-sm font-bold">
                      {t("emailLabel")}
                    </label>
                    <input
                      id={emailId}
                      type="email"
                      autoComplete="email"
                      value={email}
                      disabled={sending}
                      onChange={(event) => setEmail(event.target.value)}
                      className={inputClass}
                    />
                    <p className="mt-1 text-xs text-muted">{t("contactHint")}</p>
                  </div>
                </>
              )}

              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  required
                  checked={goodFaith}
                  disabled={sending}
                  onChange={(event) => setGoodFaith(event.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 rounded border-leaf/40"
                />
                <span>{t("goodFaith")}</span>
              </label>

              {reporter ? null : (
                <RecaptchaCheckbox onTokenChange={setRecaptchaToken} resetSignal={recaptchaReset} />
              )}

              {error ? (
                <p className="text-sm text-danger" role="alert">
                  {error}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 border-t border-leaf/15 pt-4">
                <Button type="button" variant="outline" onClick={close} disabled={sending}>
                  {tEvent("abbrechen")}
                </Button>
                <Button type="submit" variant="primary" disabled={sending || (!reporter && !recaptchaToken)}>
                  {sending ? t("sending") : t("submit")}
                </Button>
              </div>
            </form>
          )}
        </Modal>
      ) : null}
    </>
  );
}
