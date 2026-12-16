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
        size="iconSm"
        className={className}
        onClick={() => setDialogOpen(true)}
        aria-label={t("invitationCardCreate")}
        title={t("invitationCardCreate")}
      >
        <InvitationIcon />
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

// An envelope closed with a star seal: the invitation, for any occasion.
function InvitationIcon() {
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
      {/* Square, on the same 3-21 grid as the other footer icons. */}
      <rect x="3" y="3" width="18" height="18" rx="2.5" />
      {/* The flap stops short of the seal, so the star stands free. */}
      <path d="M3.5 4.5l4 3.5M20.5 4.5l-4 3.5" />
      <path
        d="M12 8.2l1.2 3.14 3.37.18-2.62 2.11.87 3.25L12 15.05l-2.82 1.83.87-3.25-2.62-2.11 3.37-.18z"
        fill="currentColor"
        strokeWidth="1"
      />
    </svg>
  );
}
