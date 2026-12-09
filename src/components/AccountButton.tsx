"use client";

import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { SignInMethods } from "@/lib/account";

// Loaded on the first click, together with the Supabase client it uses.
const AccountDialog = dynamic(() => import("./AccountDialog").then((m) => m.AccountDialog));

type AccountButtonProps = {
  email: string;
  name: string | null;
  methods: SignInMethods;
};

export function AccountButton({ email, name, methods }: AccountButtonProps) {
  const t = useTranslations("auth");
  const [open, setOpen] = useState(false);
  const [initialView, setInitialView] = useState<"overview" | "purchases">("overview");

  // Purchase mails link to /?konto=kaeufe: open the purchases view once and
  // drop only that parameter from the address.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("konto") !== "kaeufe") return;

    url.searchParams.delete("konto");
    window.history.replaceState(window.history.state, "", url);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off start from the URL
    setInitialView("purchases");
    setOpen(true);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("myAccount")}
        title={t("myAccount")}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-leaf/30 bg-[var(--surface)] text-leaf-dark shadow-(--shadow) transition hover:bg-leaf/10"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="2" />
          <path d="M4 21c0-3.9 3.6-7 8-7s8 3.1 8 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>

      {open ? (
        <AccountDialog
          email={email}
          name={name}
          methods={methods}
          initialView={initialView}
          onCloseAction={() => {
            setOpen(false);
            // The mail link's start view only applies once.
            setInitialView("overview");
          }}
        />
      ) : null}
    </>
  );
}
