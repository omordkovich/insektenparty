"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { copyToClipboard } from "@/lib/share";
import { Button } from "./Button";

type CopyPasswordButtonProps = {
  password: string;
  /** Same background as the neighbouring share/copy buttons. */
  className?: string;
};

// Owner-only icon button next to "Link kopieren" on a password-protected
// event: copies the event password, e.g. to send it after the link.
export function CopyPasswordButton({ password, className = "" }: CopyPasswordButtonProps) {
  const t = useTranslations("event");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function handleCopy() {
    if (await copyToClipboard(password)) setCopied(true);
    // Clipboard blocked: show the password so it can be copied by hand.
    else window.prompt(t("passwortFurDieEvent"), password);
  }

  return (
    <>
      <Button
        variant="outline"
        size="iconSm"
        className={className}
        onClick={handleCopy}
        aria-label={copied ? t("passwortKopiert") : t("passwortKopieren")}
        title={copied ? t("passwortKopiert") : t("passwortKopieren")}
      >
        {copied ? <CopiedIcon /> : <KeyholeIcon />}
      </Button>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? t("passwortKopiert") : ""}
      </span>
    </>
  );
}

function KeyholeIcon() {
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
      {/* A square with a keyhole, on the footer icons' 3-21 grid. */}
      <rect x="3" y="3" width="18" height="18" rx="2.5" />
      <path
        d="M12 7.25a2.5 2.5 0 0 1 1.4 4.57l.85 4.43h-4.5l.85-4.43A2.5 2.5 0 0 1 12 7.25z"
        fill="currentColor"
        strokeWidth="1"
      />
    </svg>
  );
}

// "Copied": in the same size and stroke as the keyhole it replaces.
function CopiedIcon() {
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
      <path d="M4 12.5l5 5L20 6.5" />
    </svg>
  );
}
