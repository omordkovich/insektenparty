"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import {
  QR_BLOB_REVOKE_MS,
  qrColors,
  qrFileName,
  qrShareMethod,
  qrDotsPath,
  qrLogoRect,
  qrSvgMarkup,
  qrViewBoxSize,
  displayLink,
  wrapLink,
  wrapText,
  type QrCode,
} from "@/lib/qr-svg";
import { G_LOGO_VIEWBOX, SPINNER_G, SPINNER_SPIKES } from "@/lib/logo-spinner";
import { buildShareText } from "@/lib/share";
import { Button } from "./Button";
import { Modal } from "./Modal";
import { ShareDialog } from "./ShareDialog";
import { ShareIcon } from "./ShareButtons";

type ShareQrCodeProps = {
  /** Built on the server from the event link (buildQrCode). */
  qr: QrCode;
  /** The event link the code points to (shared along with the picture). */
  url: string;
  slug: string;
  title: string;
};

// The PNG, on the design's card colour: event title (up to three lines),
// the code, and the link below it (complete, for typing in when scanning
// fails - smaller and softer than the title).
const PNG = {
  width: 1024,
  padding: 80,
  title: { fontSize: 72, lineHeight: 86, gap: 48, maxLines: 3 },
  link: { fontSize: 38, lineHeight: 50, gap: 36, opacity: 0.75 },
};

// Icon button in the event footer (next to "share", for everyone): opens
// the event link as a large QR code to scan from another phone, to save as
// a PNG or to share (picture + invitation text). Drawn in the colour of the
// design's "Made with GASTZILLA" badge straight onto the dialog - no
// background of its own; only the PNG gets the card colour underneath
// (see qrColors).
export function ShareQrCode({ qr, url, slug, title }: ShareQrCodeProps) {
  const t = useTranslations("event");
  const locale = useLocale();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState<"save" | "share" | null>(null);
  const [busy, setBusy] = useState(false);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  // The dialog heading sits inside the event's theme: its computed style
  // carries the design colours and the display font for the PNG.
  const headingRef = useRef<HTMLHeadingElement>(null);

  function close() {
    setOpen(false);
    setFailed(null);
  }

  function buildPng(): Promise<Blob> {
    const style = headingRef.current ? getComputedStyle(headingRef.current) : null;
    return renderPng(qr, {
      ...qrColors((name) => style?.getPropertyValue(name) ?? ""),
      title,
      link: displayLink(url),
      titleFont: style
        ? `${style.fontWeight} ${PNG.title.fontSize}px ${style.fontFamily}`
        : `bold ${PNG.title.fontSize}px sans-serif`,
      linkFont: `600 ${PNG.link.fontSize}px ${getComputedStyle(document.body).fontFamily}`,
    });
  }

  // Both buttons: one run at a time (a double tap would save or share twice).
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

  const handleSave = () =>
    run("save", async () => {
      const href = URL.createObjectURL(await buildPng());
      const link = document.createElement("a");
      link.href = href;
      link.download = qrFileName(slug);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(href), QR_BLOB_REVOKE_MS);
    });

  const handleShare = () =>
    run("share", async () => {
      const text = buildShareText(title, locale);
      const file = new File([await buildPng()], qrFileName(slug), { type: "image/png" });
      const method = qrShareMethod({
        canShareFiles: typeof navigator.canShare === "function" && navigator.canShare({ files: [file] }),
        canShareLink: typeof navigator.share === "function",
      });
      if (method === "files") await navigator.share({ files: [file], title, text: `${text} ${url}` });
      else if (method === "link") await navigator.share({ title, text, url });
      else setLinkDialogOpen(true);
    });

  return (
    <>
      <Button
        variant="outline"
        size="icon"
        className="bg-surface"
        onClick={() => setOpen(true)}
        aria-label={t("qrOpen")}
        title={t("qrOpen")}
      >
        <QrIcon />
      </Button>
      {open ? (
        <Modal titleId={titleId} onCloseAction={close}>
          <div className="text-center">
            <h2 ref={headingRef} id={titleId} className="px-8 font-display text-2xl text-leaf-dark">
              {t("qrTitle")}
            </h2>
            {/* Event name, code, link - the same as the PNG. */}
            <div className="mx-auto mt-4 w-full max-w-72 text-leaf-dark">
              {title ? <p className="mb-2 font-display text-xl break-words">{title}</p> : null}
              <QrSvg qr={qr} className="block h-auto w-full" />
              <p className="mt-2 text-sm font-semibold break-all opacity-75">{displayLink(url)}</p>
            </div>
            <p className="mt-4 text-sm text-muted">{t("qrHint")}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button onClick={handleSave} disabled={busy} aria-busy={busy}>
                {t("qrDownload")}
              </Button>
              <Button variant="outline" className="gap-2 bg-surface" onClick={handleShare} disabled={busy}>
                <ShareIcon />
                {t("teilen")}
              </Button>
            </div>
            {failed ? (
              <p role="alert" className="mt-3 text-sm text-danger">
                {t(failed === "save" ? "qrDownloadFailed" : "qrShareFailed")}
              </p>
            ) : null}
          </div>
        </Modal>
      ) : null}
      {linkDialogOpen ? (
        <ShareDialog url={url} title={title} onCloseAction={() => setLinkDialogOpen(false)} />
      ) : null}
    </>
  );
}

// The same drawing as qrSvgMarkup (the PNG), in currentColor.
function QrSvg({ qr, className }: { qr: QrCode; className: string }) {
  const size = qrViewBoxSize(qr.count);
  const logo = qrLogoRect(qr.count);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true" focusable="false" className={className}>
      <path fill="currentColor" fillRule="evenodd" d={qrDotsPath(qr)} />
      <svg x={logo.x} y={logo.y} width={logo.size} height={logo.size} viewBox={G_LOGO_VIEWBOX}>
        <g fill="currentColor">
          {[SPINNER_G, ...SPINNER_SPIKES].map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
      </svg>
    </svg>
  );
}

function QrIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="2" />
      <rect x="14" y="3" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="2" />
      <rect x="3" y="14" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="2" />
      <path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

type PngOptions = {
  color: string;
  background: string;
  title: string;
  link: string;
  titleFont: string;
  linkFont: string;
};

// Title, QR code, link -> canvas -> PNG blob, all in the browser.
async function renderPng(
  qr: QrCode,
  { color, background, title, link, titleFont, linkFont }: PngOptions,
): Promise<Blob> {
  // The display font may not be loaded yet if nothing on the page used it.
  try {
    await Promise.all([document.fonts.load(titleFont, title), document.fonts.load(linkFont, link)]);
  } catch {
    // Falls back to the next font in the stack.
  }
  const qrPixels = PNG.width - 2 * PNG.padding;
  const image = await loadImage(
    `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvgMarkup(qr, { pixels: qrPixels, color, background }))}`,
  );

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("no canvas");
  const measure = (text: string) => context.measureText(text).width;
  context.font = titleFont;
  const titleLines = wrapText(title, qrPixels, measure, PNG.title.maxLines);
  context.font = linkFont;
  const linkLines = wrapLink(link, qrPixels, measure);
  const titleHeight = titleLines.length > 0 ? titleLines.length * PNG.title.lineHeight + PNG.title.gap : 0;
  const linkHeight = PNG.link.gap + linkLines.length * PNG.link.lineHeight;

  canvas.width = PNG.width;
  canvas.height = PNG.padding + titleHeight + qrPixels + linkHeight + PNG.padding;
  // Resizing the canvas resets its state.
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = color;
  context.textAlign = "center";
  context.textBaseline = "middle";

  context.font = titleFont;
  titleLines.forEach((line, index) => {
    context.fillText(line, PNG.width / 2, PNG.padding + (index + 0.5) * PNG.title.lineHeight);
  });
  const qrTop = PNG.padding + titleHeight;
  context.drawImage(image, PNG.padding, qrTop, qrPixels, qrPixels);
  context.font = linkFont;
  context.globalAlpha = PNG.link.opacity;
  const linkTop = qrTop + qrPixels + PNG.link.gap;
  linkLines.forEach((line, index) => {
    context.fillText(line, PNG.width / 2, linkTop + (index + 0.5) * PNG.link.lineHeight);
  });
  context.globalAlpha = 1;

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no blob"))), "image/png");
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("image did not load"));
    image.src = src;
  });
}
