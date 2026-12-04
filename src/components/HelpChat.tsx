"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { DEFAULT_LOCALE, isLocale, LOCALE_NAMES, type Locale } from "@/i18n/config";
import { catalogTopics, HELP_MAX_QUESTION, type HelpTopic } from "@/lib/help-knowledge";
import { HELP_EMAIL, helpMailCopyText, helpMailHref } from "@/lib/help-mail";
import { helpReplyView, type HelpReplyView } from "@/lib/help-reply";
import { Button, buttonClassName } from "./Button";
import { GastzillaSpinner } from "./GastzillaSpinner";
import { useLoggedIn } from "./useLoggedIn";

type HelpChatProps = {
  /** "panel": inside the floating help window (with a close button);
   *  "embedded": on the help page. */
  variant: "panel" | "embedded";
  onClose?: () => void;
};

type View = { name: "catalog" } | { name: "topic"; topic: HelpTopic } | { name: "other" };

// The help chat (docs/superpowers/specs/2026-11-27-hilfe-chat-design.md):
// question catalogue with fixed answers for everyone; "Sonstiges" asks the
// AI for signed-in users and otherwise prepares an email to us.
export function HelpChat({ variant, onClose }: HelpChatProps) {
  const t = useTranslations("help");
  const rawLocale = useLocale();
  const locale: Locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  // null (not known yet) counts as signed out: the mail path always works.
  const signedIn = useLoggedIn() === true;
  const [view, setView] = useState<View>({ name: "catalog" });
  // One live region that is always mounted - screen readers announce only
  // changes inside a region that already exists.
  const [announcement, setAnnouncement] = useState("");
  const headingId = useId();
  const viewRef = useRef<HTMLDivElement>(null);
  const firstView = useRef(true);

  // A view change unmounts the button that had focus: move focus to the new
  // view so keyboard and screen-reader users stay inside the chat.
  useEffect(() => {
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    viewRef.current?.focus();
  }, [view]);

  function show(next: View) {
    setView(next);
    setAnnouncement(next.name === "topic" ? `${next.topic.question} ${next.topic.answer}` : "");
  }

  return (
    <section aria-labelledby={headingId} className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-3">
        {/* On the help page the page title already says "Hilfe". */}
        <h2 id={headingId} className={variant === "embedded" ? "sr-only" : "font-display text-2xl text-leaf-dark"}>
          {t("title")}
        </h2>
        {variant === "panel" && onClose ? (
          <Button variant="outline" size="icon" onClick={onClose} aria-label={t("close")}>
            <span aria-hidden="true" className="text-xl leading-none">
              ×
            </span>
          </Button>
        ) : null}
      </div>
      <div
        ref={viewRef}
        tabIndex={-1}
        className={`mt-3 min-h-0 flex-1 outline-none ${variant === "panel" ? "overflow-y-auto pr-1" : ""}`}
      >
        {view.name === "catalog" ? (
          <Catalog locale={locale} onPick={show} />
        ) : view.name === "topic" ? (
          <TopicAnswer topic={view.topic} onBack={() => show({ name: "catalog" })} onOther={() => show({ name: "other" })} />
        ) : (
          <OtherRequest
            locale={locale}
            signedIn={signedIn}
            onBack={() => show({ name: "catalog" })}
            announce={setAnnouncement}
          />
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </section>
  );
}

function Catalog({ locale, onPick }: { locale: Locale; onPick: (view: View) => void }) {
  const t = useTranslations("help");
  const itemClass =
    "flex w-full items-center gap-2 rounded-xl border border-leaf/20 bg-surface px-4 py-3 text-left font-semibold text-ink transition-[background-color] hover:bg-leaf/10";
  return (
    <div>
      <p className="text-muted">{t("intro")}</p>
      <ul className="mt-3 space-y-2">
        {catalogTopics(locale).map((topic) => (
          <li key={topic.id}>
            <button type="button" className={itemClass} onClick={() => onPick({ name: "topic", topic })}>
              <span aria-hidden="true" className="text-leaf">
                ›
              </span>
              {topic.question}
            </button>
          </li>
        ))}
        <li>
          <button type="button" className={itemClass} onClick={() => onPick({ name: "other" })}>
            <span aria-hidden="true" className="text-leaf">
              ›
            </span>
            {t("other")}
          </button>
        </li>
      </ul>
    </div>
  );
}

function TopicAnswer({ topic, onBack, onOther }: { topic: HelpTopic; onBack: () => void; onOther: () => void }) {
  const t = useTranslations("help");
  return (
    <div>
      <h3 className="font-bold text-ink">{topic.question}</h3>
      <div className="mt-2 space-y-2 rounded-2xl bg-leaf/10 p-4 text-ink">
        {topic.answer.split("\n\n").map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" onClick={onBack}>
          {t("back")}
        </Button>
        <Button variant="secondary" onClick={onOther}>
          {t("notHelpful")}
        </Button>
      </div>
    </div>
  );
}

type OtherRequestProps = {
  locale: Locale;
  signedIn: boolean;
  onBack: () => void;
  announce: (text: string) => void;
};

function OtherRequest({ locale, signedIn, onBack, announce }: OtherRequestProps) {
  const t = useTranslations("help");
  const replyRef = useRef<HTMLDivElement>(null);
  const fieldId = useId();
  const hintId = useId();
  const [text, setText] = useState("");
  const [asking, setAsking] = useState(false);
  const [reply, setReply] = useState<HelpReplyView | null>(null);

  async function ask() {
    const question = text.trim();
    if (question === "" || asking) return;
    setAsking(true);
    announce(t("asking"));
    let view: HelpReplyView;
    try {
      const response = await fetch("/api/help/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, locale }),
      });
      const body: unknown = await response.json().catch(() => null);
      view = helpReplyView(response.status, body);
    } catch {
      view = { kind: "mail", reason: "error" };
    }
    setAsking(false);
    setReply(view);
    announce(view.kind === "answer" ? view.answer : t(`reason.${view.reason}`));
  }

  // The ask button is gone once the reply shows: keep focus in the chat.
  useEffect(() => {
    if (reply !== null) replyRef.current?.focus();
  }, [reply]);

  function askAnother() {
    setReply(null);
    setText("");
  }

  return (
    <div>
      <h3 className="font-bold text-ink">{t("otherHeading")}</h3>
      <p className="mt-1 text-sm text-muted">{signedIn ? t("otherIntroSignedIn") : t("otherIntroSignedOut")}</p>

      {reply === null ? (
        <div className="mt-3">
          <label htmlFor={fieldId} className="sr-only">
            {t("otherHeading")}
          </label>
          <textarea
            id={fieldId}
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={HELP_MAX_QUESTION}
            rows={4}
            placeholder={t("placeholder")}
            aria-describedby={hintId}
            disabled={asking}
            className="w-full resize-y rounded-xl border border-leaf/30 bg-surface px-3 py-2 text-ink outline-none focus:border-leaf focus:ring-2 focus:ring-[var(--ring)]"
          />
          <div id={hintId} className="flex justify-between gap-3 text-xs text-muted">
            <span>{t("privacyHint")}</span>
            <span className="shrink-0">{t("charsLeft", { count: Math.max(0, HELP_MAX_QUESTION - text.length) })}</span>
          </div>
          <div className="mt-3">
            {signedIn ? (
              // The AI answer takes a few seconds: the spinner shows that
              // something is happening (the text is announced via announce()).
              <div className="flex items-center gap-3">
                <Button onClick={ask} disabled={asking || text.trim() === ""}>
                  {asking ? t("asking") : t("ask")}
                </Button>
                {asking ? <GastzillaSpinner size={36} /> : null}
              </div>
            ) : (
              <MailActions locale={locale} text={text} />
            )}
          </div>
        </div>
      ) : (
        <div ref={replyRef} tabIndex={-1} className="mt-3 space-y-3 outline-none">
          <p className="ml-auto w-fit max-w-[90%] whitespace-pre-line rounded-2xl bg-honey/20 px-4 py-2 text-ink">
            {text.trim()}
          </p>
          {reply.kind === "answer" ? (
            <>
              <p className="w-fit max-w-[95%] whitespace-pre-line rounded-2xl bg-leaf/10 px-4 py-3 text-ink">
                {reply.answer}
              </p>
              <p className="text-xs text-muted">{t("aiNotice")}</p>
              <p className="text-sm font-semibold text-ink">{t("notHelpful")}</p>
              <MailActions locale={locale} text={text} />
            </>
          ) : (
            <>
              <p className="text-ink">{t(`reason.${reply.reason}`)}</p>
              <MailActions locale={locale} text={text} />
            </>
          )}
          <Button variant="outline" onClick={askAnother}>
            {t("askAnother")}
          </Button>
        </div>
      )}

      <div className="mt-4">
        <Button variant="outline" onClick={onBack}>
          {t("back")}
        </Button>
      </div>
    </div>
  );
}

// "Per E-Mail senden" plus the fallback for visitors without a mail program.
function MailActions({ locale, text }: { locale: Locale; text: string }) {
  const t = useTranslations("help");
  const [copied, setCopied] = useState(false);
  const question = text.trim();
  const subject = t("mailSubject");
  const href = helpMailHref({
    subject,
    text: question,
    languageLine: t("languageLine", { language: LOCALE_NAMES[locale] }),
  });

  async function copy() {
    try {
      await navigator.clipboard.writeText(helpMailCopyText({ subject, text: question }));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-2">
      {question === "" ? (
        <Button disabled>{t("sendMail")}</Button>
      ) : (
        <a href={href} className={buttonClassName("primary")}>
          {t("sendMail")}
        </a>
      )}
      <p className="text-sm text-muted">
        {t("noMailClient")}{" "}
        <a href={`mailto:${HELP_EMAIL}`} className="underline underline-offset-2 hover:text-leaf-dark">
          {HELP_EMAIL}
        </a>
        .{" "}
        <button
          type="button"
          onClick={copy}
          disabled={question === ""}
          className="font-semibold text-leaf-dark underline underline-offset-2 disabled:opacity-50"
        >
          {copied ? t("copied") : t("copyText")}
        </button>
      </p>
    </div>
  );
}
