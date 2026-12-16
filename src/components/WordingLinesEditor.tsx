"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { InvitationLine, InvitationWording, WordingKey } from "@/lib/invitation-text";
import { CharCounter } from "./CharCounter";

// Message keys (namespace "event") of the editable lines' names.
const WORDING_LABEL_KEYS = {
  greeting: "wordingGreeting",
  intro: "wordingIntro",
  callToAction: "aufforderungZumEintragen",
  closing: "gruss",
} as const satisfies Record<WordingKey, string>;

/** A fixed line that is not text (e.g. the QR code on the card). */
export type CustomLine = { kind: "custom"; key: string; node: ReactNode };

type WordingLinesEditorProps = {
  lines: (InvitationLine | CustomLine)[];
  wording: InvitationWording;
  maxLength: Record<WordingKey, number>;
  onChange: (next: InvitationWording) => void;
};

// The invitation text and card, line by line: the event's facts fixed (bold),
// the owner's wording around them as text fields.
export function WordingLinesEditor({ lines, wording, maxLength, onChange }: WordingLinesEditorProps) {
  const t = useTranslations("event");

  return (
    // No own scroll area: the dialog itself scrolls (one scrollbar), and
    // the length limits keep the text short.
    <div className="mt-4 space-y-1.5 p-1 text-left">
      {lines.map((line, index) =>
        line.kind === "fixed" ? (
          <p key={`fixed-${index}`} className="break-words px-2 font-bold leading-snug text-muted">
            {line.text}
          </p>
        ) : line.kind === "custom" ? (
          <div key={line.key} className="px-2 font-bold leading-snug text-muted">
            {line.node}
          </div>
        ) : (
          <div key={line.key}>
            <textarea
              aria-label={t("wordingEdit", { label: t(WORDING_LABEL_KEYS[line.key]) })}
              value={wording[line.key]}
              maxLength={maxLength[line.key]}
              onChange={(event) => onChange({ ...wording, [line.key]: event.target.value })}
              rows={1}
              className="field-sizing-content block w-full resize-none rounded-lg border border-leaf/30 bg-[var(--surface-solid)] px-2 py-0.5 leading-snug text-muted focus-visible:outline-2 focus-visible:outline-offset-0"
            />
            <CharCounter length={wording[line.key].length} max={maxLength[line.key]} />
          </div>
        ),
      )}
    </div>
  );
}
