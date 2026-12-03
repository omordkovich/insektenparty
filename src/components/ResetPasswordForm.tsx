"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useId, useState, type SubmitEvent } from "react";
import { PASSWORD_MIN_LENGTH, validateNewPassword } from "@/lib/password";
import { PasswordHint } from "./PasswordHint";
import { createClient } from "@/lib/supabase/client";
import { Button } from "./Button";
import { useErrorText } from "./useErrorText";

export function ResetPasswordForm() {
  const t = useTranslations("auth");
  const errorText = useErrorText();
  const passwordId = useId();
  const passwordConfirmId = useId();
  const passwordHintId = useId();

  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setFieldError(null);
    setSubmitError(null);

    const passwordError = validateNewPassword(password);
    if (passwordError) {
      setFieldError(errorText(passwordError));
      return;
    }
    if (password !== passwordConfirm) {
      setFieldError(t("diePassworterStimmenNicht"));
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setSubmitError(error.message);
        return;
      }
      setDone(true);
    } catch {
      setSubmitError(t("etwasIstSchiefgelaufenBitte"));
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-4 text-center">
        <p>{t("deinPasswortWurdeErfolgreich")}</p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-button-primary px-4 font-bold text-button-primary-text transition hover:brightness-90"
        >
          {t("zurStartseite")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div>
        <label htmlFor={passwordId} className="mb-1 block text-sm font-bold">
          {t("neuesPasswort")}
        </label>
        <input
          id={passwordId}
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          value={password}
          disabled={saving}
          onChange={(event) => setPassword(event.target.value)}
          aria-describedby={passwordHintId}
          className="w-full rounded-xl border border-leaf/25 bg-field px-3 py-3"
        />
        <PasswordHint id={passwordHintId} />
      </div>

      <div>
        <label htmlFor={passwordConfirmId} className="mb-1 block text-sm font-bold">
          {t("neuesPasswortWiederholen")}
        </label>
        <input
          id={passwordConfirmId}
          name="passwordConfirm"
          type="password"
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          value={passwordConfirm}
          disabled={saving}
          onChange={(event) => setPasswordConfirm(event.target.value)}
          className="w-full rounded-xl border border-leaf/25 bg-field px-3 py-3"
        />
      </div>

      {fieldError || submitError ? (
        <p className="text-sm text-danger" role="alert">
          {fieldError ?? submitError}
        </p>
      ) : null}

      <Button variant="primary" type="submit" className="w-full" disabled={saving}>
        {saving ? t("saving") : t("passwortSpeichern")}
      </Button>
    </form>
  );
}
