"use client";

import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import type { EventPlan } from "@/lib/event-plan";
import { LOGO_MAX_ORIGINAL_BYTES } from "@/lib/event-logo";
import { cropOutputSize, initialCrop, type Crop } from "@/lib/logo-crop";
import { formatPrice, PRODUCTS, type UnlockContext } from "@/lib/products";
import { Button } from "./Button";
import { LockIcon } from "./EditIcons";
import { LogoCropper } from "./LogoCropper";
import { Modal } from "./Modal";
import { UnlockDialog } from "./UnlockDialog";

type LogoDialogProps = {
  eventId: string;
  plan: EventPlan;
  /** The event's own logo, if it has one: the dialog then deletes it. */
  logoUrl: string | null;
  unlock: UnlockContext;
  onCloseAction: () => void;
};

const ACCEPTED_TYPES = ["image/png", "image/jpeg"];
// The first scaling step stays below this edge (iOS limits canvas pixels).
const MAX_STEP_EDGE = 2048;

// The crop as a PNG of edge cropOutputSize(crop): big crops scaled down in
// halving steps (one big jump would look grainy), small ones as they are.
async function renderCrop(bitmap: ImageBitmap, crop: Crop): Promise<Blob> {
  const out = cropOutputSize(crop);
  let edge = out;
  while (edge * 2 < crop.size && edge * 2 <= MAX_STEP_EDGE) edge *= 2;
  let canvas = document.createElement("canvas");
  canvas.width = edge;
  canvas.height = edge;
  let context = canvas.getContext("2d");
  if (!context) throw new Error("no 2d context");
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, crop.x, crop.y, crop.size, crop.size, 0, 0, edge, edge);
  while (edge > out) {
    const next = Math.max(out, Math.round(edge / 2));
    const smaller = document.createElement("canvas");
    smaller.width = next;
    smaller.height = next;
    context = smaller.getContext("2d");
    if (!context) throw new Error("no 2d context");
    context.imageSmoothingQuality = "high";
    context.drawImage(canvas, 0, 0, edge, edge, 0, 0, next, next);
    canvas = smaller;
    edge = next;
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob failed"))), "image/png");
  });
}

// Owner toolbar "Eigenes Logo" / "Logo löschen". A free event sees the
// purchase hint (like "Schriften & Farben"). A paid event without its own
// logo: the rights tick, the picture, then the visible part under the circle
// ("Übernehmen" uploads it). With its own logo: delete it for good.
export function LogoDialog({ eventId, plan, logoUrl, unlock, onCloseAction }: LogoDialogProps) {
  const t = useTranslations("logoDialog");
  const tEvent = useTranslations("eventDialog");
  const tErrors = useTranslations("errors");
  const locale = useLocale();
  const router = useRouter();
  const titleId = useId();
  const rightsId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const locked = plan !== "paid";
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [picture, setPicture] = useState<{ bitmap: ImageBitmap; crop: Crop } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unlockOpen, setUnlockOpen] = useState(false);

  // A decoded photo holds a lot of memory: free it when replaced or closed.
  useEffect(() => {
    const bitmap = picture?.bitmap;
    return () => bitmap?.close();
  }, [picture?.bitmap]);

  async function onFileChosen(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // The same file may be chosen again after "Anderes Bild".
    event.target.value = "";
    if (!file) return;
    setError(null);
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError(tErrors("logoInvalidType"));
      return;
    }
    if (file.size > LOGO_MAX_ORIGINAL_BYTES) {
      setError(t("originalTooLarge"));
      return;
    }
    try {
      // Phone photos the right way up.
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      setPicture({ bitmap, crop: initialCrop(bitmap.width, bitmap.height) });
    } catch {
      setError(t("unreadable"));
    }
  }

  async function send(request: () => Promise<Response>, fallback: string): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const response = await request();
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error ?? fallback);
        setBusy(false);
        return false;
      }
      router.refresh();
      onCloseAction();
      return true;
    } catch {
      setError(fallback);
      setBusy(false);
      return false;
    }
  }

  async function upload() {
    if (!picture) return;
    await send(async () => {
      const form = new FormData();
      form.append("file", await renderCrop(picture.bitmap, picture.crop), "logo.png");
      form.append("rightsConfirmed", String(rightsConfirmed));
      return fetch(`/api/events/${eventId}/logo`, { method: "POST", body: form });
    }, tErrors("logoUploadFailed"));
  }

  async function remove() {
    await send(() => fetch(`/api/events/${eventId}/logo`, { method: "DELETE" }), t("deleteFailed"));
  }

  const errorText = error ? (
    <p className="mt-4 text-sm text-danger" role="alert">
      {error}
    </p>
  ) : null;

  if (logoUrl) {
    return (
      <Modal titleId={titleId} onCloseAction={onCloseAction} closeDisabled={busy}>
        <h2 id={titleId} className="pr-8 font-display text-2xl text-leaf-dark">
          {t("deleteTitle")}
        </h2>
        <Image
          src={logoUrl}
          alt={t("previewAlt")}
          width={128}
          height={128}
          className="mx-auto mt-4 h-32 w-32 rounded-full object-cover"
        />
        <p className="mt-4 text-sm text-ink">{t("deleteText")}</p>
        {errorText}
        <div className="mt-6 flex justify-end gap-2 border-t border-leaf/15 pt-4">
          <Button variant="outline" onClick={onCloseAction} disabled={busy}>
            {tEvent("abbrechen")}
          </Button>
          <Button variant="danger" onClick={() => void remove()} disabled={busy}>
            {busy ? t("deleting") : t("deleteConfirm")}
          </Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal titleId={titleId} onCloseAction={onCloseAction} closeDisabled={busy}>
      <h2 id={titleId} className="pr-8 font-display text-2xl text-leaf-dark">
        {t("ownLogo")}
      </h2>
      <p className="mt-2 text-sm text-ink">{t("intro")}</p>

      {locked ? (
        <div className="mt-4 rounded-2xl border border-leaf/25 bg-leaf/5 p-4">
          <p className="flex items-center gap-2 text-sm text-ink">
            <LockIcon />
            {t("upsell")}
          </p>
          <Button variant="primary" className="mt-3" onClick={() => setUnlockOpen(true)}>
            {tEvent("eventFreischalten")} ({formatPrice(PRODUCTS.paid_event.priceCents, locale)})
          </Button>
        </div>
      ) : (
        <>
          {picture ? (
            <div className="mt-4">
              <p className="mb-3 text-sm text-ink">{t("cropHint")}</p>
              <LogoCropper
                bitmap={picture.bitmap}
                crop={picture.crop}
                onChangeAction={(crop) => setPicture((current) => (current ? { ...current, crop } : current))}
              />
            </div>
          ) : null}

          <label htmlFor={rightsId} className="mt-4 flex cursor-pointer items-start gap-3 text-sm text-ink">
            <input
              id={rightsId}
              type="checkbox"
              required
              checked={rightsConfirmed}
              disabled={busy}
              onChange={(event) => setRightsConfirmed(event.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 rounded border-leaf/40"
            />
            <span>{t("rights")}</span>
          </label>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg"
            className="hidden"
            onChange={(event) => void onFileChosen(event)}
          />
          {picture ? null : (
            <div className="mt-4">
              <Button
                variant="primary"
                onClick={() => fileInputRef.current?.click()}
                disabled={!rightsConfirmed || busy}
              >
                {t("chooseImage")}
              </Button>
              <p className="mt-2 text-xs text-ink/70">{t("fileHint")}</p>
            </div>
          )}
          <p className="mt-3 text-xs text-ink/70">{t("designChangeHint")}</p>
        </>
      )}

      {errorText}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-leaf/15 pt-4">
        {picture && !locked ? (
          <button
            type="button"
            onClick={() => {
              setPicture(null);
              setError(null);
            }}
            disabled={busy}
            className="text-sm text-leaf-dark underline underline-offset-2"
          >
            {t("otherImage")}
          </button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button variant="outline" onClick={onCloseAction} disabled={busy}>
            {tEvent("abbrechen")}
          </Button>
          {picture && !locked ? (
            <Button variant="primary" onClick={() => void upload()} disabled={!rightsConfirmed || busy}>
              {busy ? t("uploading") : t("apply")}
            </Button>
          ) : null}
        </div>
      </div>

      {unlockOpen ? (
        <UnlockDialog
          kind="event"
          eventId={eventId}
          eventCredits={unlock.eventCredits}
          paymentMode={unlock.paymentMode}
          onCloseAction={() => setUnlockOpen(false)}
          // The page refresh (done by the dialog) brings the paid plan.
          onUnlockedAction={() => {}}
        />
      ) : null}
    </Modal>
  );
}
