"use client";

import dynamic from "next/dynamic";
import { useLocale } from "next-intl";
import { useState } from "react";
import type { Locale } from "@/i18n/config";
import { localizedPath } from "@/lib/page-metadata";

// Client only, loaded when it is needed (Supabase client, reCAPTCHA).
const AuthDialog = dynamic(() => import("./AuthDialog").then((m) => m.AuthDialog), { ssr: false });

// Purchase mails link to /?konto=kaeufe ("Meine Käufe"). Signed out, the
// login dialog opens first; after the login the same address opens the
// purchases in the account dialog (AccountButton).
export function PurchasesLoginPrompt() {
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState(true);

  if (!open) return null;
  return (
    <AuthDialog
      initialMode="login"
      onCloseAction={() => setOpen(false)}
      afterLoginHref={`${localizedPath("/", locale)}?konto=kaeufe`}
    />
  );
}
