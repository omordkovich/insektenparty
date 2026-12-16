"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { InvitationFacts } from "@/lib/invitation-text";
import { Button } from "./Button";
import { InvitationCardDialog, type InvitationCardInput } from "./InvitationCardDialog";

type InvitationTextButtonProps = {
  eventId: string;
  facts: InvitationFacts;
  /** QR code and design graphics for the invitation as a picture. */
  card: InvitationCardInput;
  /** Same background as the neighbouring share/copy buttons. */
  className?: string;
};

// Owner-only icon button next to "Link kopieren" that opens the
// invitation: sent as a message or as a picture.
export function InvitationTextButton({ eventId, facts, card, className = "" }: InvitationTextButtonProps) {
  const t = useTranslations("event");
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <>
      <Button
        variant="outline"
        size="icon"
        className={className}
        onClick={() => setDialogOpen(true)}
        aria-label={t("invitationCardCreate")}
        title={t("invitationCardCreate")}
      >
        <TextIcon />
      </Button>
      {dialogOpen ? (
        <InvitationCardDialog
          eventId={eventId}
          facts={facts}
          card={card}
          onCloseAction={() => setDialogOpen(false)}
        />
      ) : null}
    </>
  );
}

// A "T" as used for text tools.
function TextIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 7V5h14v2M12 5v14M9 19h6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
