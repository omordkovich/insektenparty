"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import {
  CARD,
  CARD_WORDING_MAX_LENGTH,
  cardWordingDefaults,
  cardWordingStorageKey,
  invitationCardBlocks,
  invitationCardFileName,
  invitationCardLines,
} from "@/lib/invitation-card";
import { renderInvitationCard } from "@/lib/invitation-card-render";
import { buildInvitationText, type InvitationFacts } from "@/lib/invitation-text";
import { QR_BLOB_REVOKE_MS, qrColors, qrShareMethod, type QrCode } from "@/lib/qr-svg";
import { buildShareText, buildSmsHref, copyToClipboard } from "@/lib/share";
import { useCanSendSms } from "@/lib/use-can-send-sms";
import { useStoredWording } from "@/lib/use-stored-wording";
import { Button, buttonClassName } from "./Button";
import { MessageShareDialog } from "./MessageShareDialog";
import { Modal } from "./Modal";
import { QrIcon } from "./QrIcon";
import { ShareDialog } from "./ShareDialog";
import { WordingLinesEditor } from "./WordingLinesEditor";

/** What the picture needs beyond the invitation's facts. */
export type InvitationCardInput = {
  /** Built on the server from the event link (buildQrCode). */
  qr: QrCode;
  slug: string;
  /** The design's side graphics (event page left and right). */
  leftSrc?: string;
  rightSrc?: string;
};

type InvitationCardDialogProps = {
  eventId: string;
  facts: InvitationFacts;
  card: InvitationCardInput;
  onCloseAction: () => void;
};

type CopyState = "idle" | "copied" | "failed";

// The preview is drawn again this long after the last keystroke.
const PREVIEW_DELAY_MS = 300;

// Owner-only: the invitation, edited once and sent either as a message
// (text with the link, shared or copied) or as a picture in the event's
// design (side graphics, QR code). The wording is saved in this browser
// only. The preview is the PNG itself, so what is shown is what gets
// saved or shared.
export function InvitationCardDialog({ eventId, facts, card, onCloseAction }: InvitationCardDialogProps) {
  const t = useTranslations("event");
  const locale = useLocale();
  const titleId = useId();
  const passwordId = useId();
  const { qr, slug } = card;
  const { wording, update, reset } = useStoredWording(
    cardWordingStorageKey(eventId),
    cardWordingDefaults(locale),
    CARD_WORDING_MAX_LENGTH,
  );
  // Protected events: the owner decides whether the password goes into the
  // invitation (text and picture alike) or is sent separately.
  const [showPassword, setShowPassword] = useState(true);
  const shown: InvitationFacts = { ...facts, password: showPassword ? facts.password : null };
  const text = buildInvitationText(shown, wording, locale);
  const canSendSms = useCanSendSms();

  const [preview, setPreview] = useState<string | null>(null);
  const [failed, setFailed] = useState<"save" | "share" | null>(null);
  const [busy, setBusy] = useState(false);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [messageDialogOpen, setMessageDialogOpen] = useState(false);
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const fallbackRef = useRef<HTMLTextAreaElement>(null);
  // The heading sits inside the event's theme: its computed style carries
  // the design colours and the display font.
  const headingRef = useRef<HTMLHeadingElement>(null);

  const blocks = invitationCardBlocks(shown, wording, locale);
  // The stored wording is parsed anew on every render: the preview follows
  // the card's content, not the object.
  const blocksKey = JSON.stringify(blocks);

  useEffect(() => {
    if (copyState === "failed") fallbackRef.current?.select();
    if (copyState !== "copied") return;
    const timer = window.setTimeout(() => setCopyState("idle"), 2500);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  function buildPng(): Promise<Blob> {
    const style = headingRef.current ? getComputedStyle(headingRef.current) : null;
    const variable = (name: string) => style?.getPropertyValue(name).trim() ?? "";
    return renderInvitationCard({
      qr,
      blocks,
      ...qrColors(variable),
      page: { top: variable("--bg-top"), mid: variable("--bg-mid"), bottom: variable("--bg-bottom") },
      surface: variable("--surface"),
      edge: variable("--leaf"),
      shadow: variable("--shadow"),
      displayFont: style?.fontFamily || "sans-serif",
      displayWeight: style?.fontWeight || "700",
      bodyFont: getComputedStyle(document.body).fontFamily || "sans-serif",
      leftSrc: card.leftSrc,
      rightSrc: card.rightSrc,
    });
  }
  // The latest buildPng for the preview effect, which runs on text changes only.
  const buildPngRef = useRef(buildPng);
  useEffect(() => {
    buildPngRef.current = buildPng;
  });

  // The picture on screen, with the content it was drawn from: saving and
  // sharing use it as long as nothing changed since (the very image the
  // owner sees, and no drawing before the share sheet, which phones only
  // open right after a tap).
  const shownRef = useRef<{ key: string; blob: Blob; url: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const blob = await buildPngRef.current();
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        // The old picture is freed only once the new one replaces it.
        if (shownRef.current) URL.revokeObjectURL(shownRef.current.url);
        shownRef.current = { key: blocksKey, blob, url };
        setPreview(url);
      } catch {
        // The preview stays as it was; saving reports its own error.
      }
    }, PREVIEW_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [blocksKey]);

  useEffect(
    () => () => {
      if (shownRef.current) URL.revokeObjectURL(shownRef.current.url);
    },
    [],
  );

  function currentPng(): Promise<Blob> {
    const latest = shownRef.current;
    return latest && latest.key === blocksKey ? Promise.resolve(latest.blob) : buildPng();
  }

  // Both picture buttons: one run at a time (a double tap would save or share twice).
  async function run(kind: "save" | "share", action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setFailed(null);
    try {
      await action();
    } catch (error) {
      // The visitor closed the share sheet - nothing to do.
      if (!(error instanceof DOMException && error.name === "AbortError")) setFailed(kind);
    } finally {
      setBusy(false);
    }
  }

  const handleSaveImage = () =>
    run("save", async () => {
      const href = URL.createObjectURL(await currentPng());
      const link = document.createElement("a");
      link.href = href;
      link.download = invitationCardFileName(slug);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(href), QR_BLOB_REVOKE_MS);
    });

  const handleShareImage = () =>
    run("share", async () => {
      const shareText = buildShareText(facts.title, locale);
      const file = new File([await currentPng()], invitationCardFileName(slug), { type: "image/png" });
      const method = qrShareMethod({
        canShareFiles: typeof navigator.canShare === "function" && navigator.canShare({ files: [file] }),
        canShareLink: typeof navigator.share === "function",
      });
      if (method === "files")
        await navigator.share({ files: [file], title: facts.title, text: `${shareText} ${facts.url}` });
      else if (method === "link") await navigator.share({ title: facts.title, text: shareText, url: facts.url });
      else setLinkDialogOpen(true);
    });

  // Same as sharing on the event page: the device's share sheet where there
  // is one, our own platform list otherwise - but with the whole text.
  async function handleShareText() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: t("invitationSubject", { title: facts.title }), text });
        return;
      } catch (error) {
        // Closed the share sheet - nothing to do.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    setMessageDialogOpen(true);
  }

  async function handleCopyText() {
    setCopyState((await copyToClipboard(text)) ? "copied" : "failed");
  }

  const lines = invitationCardLines(shown, locale).map((line, index) =>
    line.kind === "qr"
      ? {
          kind: "custom" as const,
          key: `qr-${index}`,
          node: (
            <span className="inline-flex items-center gap-2">
              <QrIcon />
              {t("invitationCardQrLine")}
            </span>
          ),
        }
      : line,
  );

  return (
    <>
      <Modal titleId={titleId} onCloseAction={onCloseAction}>
        <h2 ref={headingRef} id={titleId} className="pr-10 font-display text-2xl text-leaf-dark">
          {t("invitationCardTitle")}
        </h2>
        <p className="mt-2 text-sm text-muted">{t("invitationCardHint")}</p>

        {facts.password ? (
          <div className="mt-3">
            <label htmlFor={passwordId} className="inline-flex items-center gap-2 text-sm font-semibold">
              <input
                id={passwordId}
                type="checkbox"
                checked={showPassword}
                onChange={(event) => setShowPassword(event.target.checked)}
                className="h-5 w-5 rounded border-leaf/40"
              />
              {t("invitationPasswordShow")}
            </label>
            {showPassword ? null : (
              <p className="mt-2 rounded-lg border border-leaf/20 bg-[var(--surface-solid)] px-3 py-2 text-sm">
                {t.rich("invitationCardPasswordHint", {
                  password: facts.password,
                  strong: (chunks) => <strong className="select-all break-all">{chunks}</strong>,
                })}
              </p>
            )}
          </div>
        ) : null}

        <WordingLinesEditor
          lines={lines}
          wording={wording}
          maxLength={CARD_WORDING_MAX_LENGTH}
          onChange={update}
        />

        {/* The PNG itself; a box in card proportions until the first one is
            drawn, so nothing jumps. */}
        <div
          className="mx-auto mt-4 w-full max-w-72 overflow-hidden rounded-xl border border-leaf/20 shadow-(--shadow)"
          style={{ aspectRatio: `${CARD.width} / ${CARD.height}` }}
        >
          {preview ? (
            // A blob URL of the card: next/image can't optimise it.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt={t("invitationCardPreview")} className="block h-full w-full" />
          ) : (
            <div className="h-full w-full animate-pulse bg-[var(--surface-solid)]" />
          )}
        </div>

        {copyState === "failed" ? (
          <div className="mt-4">
            <p className="text-sm text-muted">{t("kopierenWirdVonDeinem")}</p>
            <textarea
              ref={fallbackRef}
              readOnly
              value={text}
              rows={6}
              aria-label={t("headingZumKopieren", { heading: t("invitationCardTitle") })}
              className="mt-2 block w-full rounded-xl border border-leaf/30 bg-[var(--surface-solid)] px-3 py-2 text-sm text-muted"
            />
          </div>
        ) : null}
        {failed ? (
          <p role="alert" className="mt-3 text-sm text-danger">
            {t(failed === "save" ? "qrDownloadFailed" : "qrShareFailed")}
          </p>
        ) : null}

        {/* As a message (text with the link) or as the picture above. */}
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <Button variant="outline" onClick={handleShareText}>
            {t("textTeilen")}
          </Button>
          <Button variant="outline" onClick={handleCopyText}>
            {copyState === "copied" ? t("kopiert") : t("copyText")}
          </Button>
          {/* The SMS app with the text filled in; the host picks the guests
              there and sends from their own number. */}
          {canSendSms ? (
            <a href={buildSmsHref(text)} className={`${buttonClassName("outline")} sm:col-span-2`}>
              {t("invitationSendSms")}
            </a>
          ) : null}
          <Button variant="outline" onClick={handleShareImage} disabled={busy} aria-busy={busy}>
            {t("invitationShareImage")}
          </Button>
          <Button onClick={handleSaveImage} disabled={busy} aria-busy={busy}>
            {t("invitationSaveImage")}
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={reset}>
            {t("zurucksetzen")}
          </Button>
          <Button variant="outline" onClick={onCloseAction}>
            {t("schliessen")}
          </Button>
        </div>
        <p aria-live="polite" className="sr-only">
          {copyState === "copied" ? t("invitationTextCopied") : ""}
        </p>
      </Modal>
      {linkDialogOpen ? (
        <ShareDialog url={facts.url} title={facts.title} onCloseAction={() => setLinkDialogOpen(false)} />
      ) : null}
      {messageDialogOpen ? (
        <MessageShareDialog
          text={text}
          url={facts.url}
          subject={t("invitationSubject", { title: facts.title })}
          onCloseAction={() => setMessageDialogOpen(false)}
        />
      ) : null}
    </>
  );
}
