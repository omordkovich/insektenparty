"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import {
  buildInvitationText,
  invitationLines,
  type InvitationFacts,
  wordingDefaults,
  WORDING_MAX_LENGTH,
  type WordingKind,
  wordingStorageKey,
} from "@/lib/invitation-text";
import { copyToClipboard } from "@/lib/share";
import { useStoredWording } from "@/lib/use-stored-wording";
import { Button } from "./Button";
import { MessageShareDialog } from "./MessageShareDialog";
import { ShareIcon } from "./ShareButtons";
import { Modal } from "./Modal";
import { WordingLinesEditor } from "./WordingLinesEditor";

type CopyState = "idle" | "copied" | "failed";

type InvitationTextDialogProps = {
  eventId: string;
  facts: InvitationFacts;
  /** "dateFixed": the message after a date poll instead of the invitation. */
  kind?: WordingKind;
  onCloseAction: () => void;
};

// Message keys (namespace "event") per kind of text.
const KIND_TEXT_KEYS = {
  invitation: { heading: "invitationText", subject: "invitationSubject", intro: "nurFurDichSichtbar", copied: "invitationTextCopied" },
  dateFixed: { heading: "terminStehtFestGaste", subject: "terminStehtFestTitle", intro: "schickDeinenGastenDen", copied: "textCopied" },
} as const;

// Owner-only overlay: an invitation text built from the event's facts and
// link (fixed) with editable wording around them, saved in this browser
// only. Event fields edited on the page flow in via the refresh
// InlineEditShell triggers after each save.
export function InvitationTextDialog({
  eventId,
  facts,
  kind = "invitation",
  onCloseAction,
}: InvitationTextDialogProps) {
  const t = useTranslations("event");
  const titleId = useId();
  const locale = useLocale();
  const keys = KIND_TEXT_KEYS[kind];
  const texts = {
    heading: t(keys.heading),
    intro: t(keys.intro),
    copied: t(keys.copied),
    subject: (title: string) => t(keys.subject, { title }),
  };
  const { wording, update, reset } = useStoredWording(
    wordingStorageKey(eventId, kind),
    wordingDefaults(locale)[kind],
  );
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const fallbackRef = useRef<HTMLTextAreaElement>(null);
  const text = buildInvitationText(facts, wording, locale);

  useEffect(() => {
    if (copyState === "failed") fallbackRef.current?.select();
    if (copyState !== "copied") return;
    const timer = window.setTimeout(() => setCopyState("idle"), 2500);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  // Same as sharing on the event page: the device's share sheet where there
  // is one, our own platform list otherwise - but with the whole text.
  async function handleShare() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: texts.subject(facts.title), text });
        return;
      } catch (error) {
        // Closed the share sheet - nothing to do.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    setShareDialogOpen(true);
  }

  async function handleCopy() {
    setCopyState((await copyToClipboard(text)) ? "copied" : "failed");
  }

  return (
    <Modal titleId={titleId} onCloseAction={onCloseAction}>
      <h2 id={titleId} className="pr-10 font-display text-2xl text-leaf-dark">
        {texts.heading}
      </h2>
      <p className="mt-2 text-sm text-muted">{texts.intro}</p>

      <WordingLinesEditor
        lines={invitationLines(facts, locale)}
        wording={wording}
        maxLength={WORDING_MAX_LENGTH}
        onChange={update}
      />

      {copyState === "failed" ? (
        <div className="mt-4">
          <p className="text-sm text-muted">
            {t("kopierenWirdVonDeinem")}
          </p>
          <textarea
            ref={fallbackRef}
            readOnly
            value={text}
            rows={6}
            aria-label={t("headingZumKopieren", { heading: texts.heading })}
            className="mt-2 block w-full rounded-xl border border-leaf/30 bg-[var(--surface-solid)] px-3 py-2 text-sm text-muted"
          />
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={reset}>
          {t("zurucksetzen")}
        </Button>
        <Button variant="outline" onClick={onCloseAction}>
          {t("schliessen")}
        </Button>
        <Button variant="outline" onClick={handleShare} className="gap-2">
          <ShareIcon />
          {t("teilen")}
        </Button>
        <Button variant="primary" onClick={handleCopy}>
          {copyState === "copied" ? t("kopiert") : t("copyText")}
        </Button>
      </div>
      {shareDialogOpen ? (
        <MessageShareDialog
          text={text}
          url={facts.url}
          subject={texts.subject(facts.title)}
          onCloseAction={() => setShareDialogOpen(false)}
        />
      ) : null}
      <p aria-live="polite" className="sr-only">
        {copyState === "copied" ? texts.copied : ""}
      </p>
    </Modal>
  );
}
