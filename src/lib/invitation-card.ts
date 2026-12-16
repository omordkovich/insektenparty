// The invitation card (a PNG the owner saves or shares, see
// InvitationCardDialog): the same structure and wording as the invitation
// text, with the QR code instead of the link. The wording is short enough
// for the card and phrased so it fits one person as well as a whole group,
// and the code as well as the link. Kept free of React and the
// DOM so it can be tested; invitation-card-render.ts draws it.

import type { Locale } from "@/i18n/config";
import {
  factLabels,
  type InvitationFacts,
  type InvitationLine,
  type InvitationWording,
  whenText,
  type WordingKey,
} from "@/lib/invitation-text";
import { displayLink, wrapLink, wrapText } from "@/lib/qr-svg";

/** Shorter than the text's limits: everything has to fit on the card. */
export const CARD_WORDING_MAX_LENGTH: Record<WordingKey, number> = {
  greeting: 40,
  intro: 120,
  callToAction: 120,
  closing: 80,
};

// Addresses no one in particular, so the owner can make it personal; "hier"
// points at the code on the card and at the link in the text alike.
const CARD_WORDING: Record<Locale, InvitationWording> = {
  de: {
    greeting: "Hallo!",
    intro: "Herzliche Einladung zu:",
    callToAction: "Hier zusagen und eintragen:",
    closing: "Ich freue mich!",
  },
  en: {
    greeting: "Hi there!",
    intro: "You're invited to:",
    callToAction: "RSVP and sign up here:",
    closing: "Hope to see you there!",
  },
  ru: {
    greeting: "Привет!",
    intro: "Приглашаю вас на:",
    callToAction: "Ответьте и запишитесь здесь:",
    closing: "Жду вас!",
  },
};

// A poll is voted on via the code - the card has no link to click.
const CARD_VOTING: Record<Locale, string> = {
  de: "wird abgestimmt - bitte über den Code abstimmen",
  en: "being voted on - scan the code to vote",
  ru: "идёт голосование - отсканируйте код, чтобы проголосовать",
};

export function cardWordingDefaults(locale: Locale): InvitationWording {
  return CARD_WORDING[locale];
}

export function cardWordingStorageKey(eventId: string): string {
  return `gastzilla:invitation-card-wording:${eventId}`;
}

export function invitationCardFileName(slug: string): string {
  return `gastzilla-einladung-${slug}.png`;
}

export type CardLine = InvitationLine | { kind: "qr" };

/** The card's lines as the owner edits them. Never the link (the code
 *  replaces it); the password only when the owner chose to show it (the
 *  caller passes it as null otherwise). */
export function invitationCardLines(facts: InvitationFacts, locale: Locale): CardLine[] {
  const labels = factLabels(locale);
  const when = whenText(facts, locale, CARD_VOTING[locale]);
  const fixed = (text: string): CardLine[] => (text.trim() ? [{ kind: "fixed", text: text.trim() }] : []);

  return [
    { kind: "editable", key: "greeting" },
    { kind: "editable", key: "intro" },
    ...fixed(facts.title),
    ...(when ? fixed(`${labels.when}: ${when}`) : []),
    ...(facts.location.trim() ? fixed(`${labels.where}: ${facts.location.trim()}`) : []),
    { kind: "editable", key: "callToAction" },
    { kind: "qr" },
    ...(facts.password ? fixed(`${labels.password}: ${facts.password}`) : []),
    { kind: "editable", key: "closing" },
    ...fixed(facts.contactName),
  ];
}

/** How a text is set on the card: the event name in the design's display
 *  font, facts bold, wording plain, the link small. */
export type CardRole = "title" | "fact" | "wording" | "small";

export type CardBlock = { kind: "text"; role: CardRole; text: string } | { kind: "qr" };

/** What is drawn, top to bottom: the lines with the owner's wording and
 *  the link under the code (for typing in when scanning fails). */
export function invitationCardBlocks(facts: InvitationFacts, wording: InvitationWording, locale: Locale): CardBlock[] {
  const title = facts.title.trim();
  const blocks: CardBlock[] = [];
  for (const line of invitationCardLines(facts, locale)) {
    if (line.kind === "qr") {
      blocks.push({ kind: "qr" }, { kind: "text", role: "small", text: displayLink(facts.url) });
    } else if (line.kind === "editable") {
      const text = wording[line.key].trim();
      if (text) blocks.push({ kind: "text", role: "wording", text });
    } else {
      blocks.push({ kind: "text", role: line.text === title ? "title" : "fact", text: line.text });
    }
  }
  return blocks;
}

/** The card in pixels: postcard proportions (1:√2, prints as A6). Like
 *  the event page: the design's background with its side graphics whole,
 *  and the text in a translucent box (the design's container surface)
 *  that keeps `marginX`/`marginY` from the card's edges and `boxPadding`
 *  around the text. Sizes are at scale 1. */
export const CARD = {
  width: 1080,
  height: 1528,
  marginX: 80,
  marginY: 56,
  boxPadding: 56,
  /** Corner radius of the box (2rem on the page). */
  radius: 48,
  gap: 20,
  /** Around the code and before the small print. */
  qrGap: 32,
  /** Between the code and the link printed under it. */
  linkGap: 8,
  qr: 320,
  /** Never smaller, so it stays easy to scan. */
  minQr: 240,
  roles: {
    title: { fontSize: 80, lineHeight: 92 },
    fact: { fontSize: 44, lineHeight: 58 },
    wording: { fontSize: 42, lineHeight: 56 },
    small: { fontSize: 28, lineHeight: 38 },
  },
} as const;

/** Shrinks in steps of 0.05 down to this when the text doesn't fit. Only
 *  absurd input gets anywhere near it (every fact at its 200-character
 *  limit, written out): tiny text still beats text cut off the card. */
const MIN_SCALE = 0.3;
const TITLE_MAX_LINES = 3;

/** Width of `text` set in the font of `role` at `fontSize` (canvas
 *  measureText in the browser). */
export type CardMeasure = (text: string, role: CardRole, fontSize: number) => number;

export type CardItem =
  | { kind: "text"; role: CardRole; lines: string[]; fontSize: number; lineHeight: number; top: number }
  | { kind: "qr"; top: number; size: number };

export type CardBox = { x: number; y: number; width: number; height: number };

export type CardLayout = {
  items: CardItem[];
  scale: number;
  /** Where the text goes: the box minus its padding. */
  column: { x: number; width: number };
  /** The translucent box, as tall as its content and vertically centred. */
  box: CardBox;
};

/** Places the blocks in the box, vertically centred on the card. Nothing
 *  is cut but the event name (three lines at most): when the text is too
 *  long, everything shrinks step by step instead. */
export function layoutInvitationCard(blocks: CardBlock[], measure: CardMeasure): CardLayout {
  const inset = CARD.marginX + CARD.boxPadding;
  const column = { x: inset, width: CARD.width - 2 * inset };
  const available = CARD.height - 2 * (CARD.marginY + CARD.boxPadding);
  let layout = place(blocks, measure, column.width, 1);
  for (let step = 1; layout.height > available; step++) {
    const scale = Math.round((1 - step * 0.05) * 100) / 100;
    if (scale < MIN_SCALE) break;
    layout = place(blocks, measure, column.width, scale);
  }
  const height = layout.height + 2 * CARD.boxPadding;
  const y = Math.max(CARD.marginY, (CARD.height - height) / 2);
  return {
    items: layout.items.map((item) => ({ ...item, top: item.top + y + CARD.boxPadding })),
    scale: layout.scale,
    column,
    box: { x: CARD.marginX, y, width: CARD.width - 2 * CARD.marginX, height },
  };
}

function place(blocks: CardBlock[], measure: CardMeasure, width: number, scale: number) {
  const items: CardItem[] = [];
  let y = 0;
  blocks.forEach((block, index) => {
    const previous = blocks[index - 1];
    if (previous) {
      const space =
        previous.kind === "qr"
          ? CARD.linkGap
          : block.kind === "qr" || (block.kind === "text" && block.role === "small")
            ? CARD.qrGap
            : previous.kind === "text" && previous.role === "small"
              ? CARD.qrGap
              : CARD.gap;
      y += space * scale;
    }
    if (block.kind === "qr") {
      const size = Math.max(CARD.minQr, Math.round(CARD.qr * scale));
      items.push({ kind: "qr", top: y, size });
      y += size;
      return;
    }
    const fontSize = Math.round(CARD.roles[block.role].fontSize * scale);
    const lineHeight = Math.round(CARD.roles[block.role].lineHeight * scale);
    const fits = (text: string) => measure(text, block.role, fontSize);
    const lines =
      block.role === "title"
        ? wrapText(block.text, width, fits, TITLE_MAX_LINES)
        : block.role === "small"
          ? wrapLink(block.text, width, fits)
          : wrapText(block.text, width, fits, Number.POSITIVE_INFINITY);
    items.push({ kind: "text", role: block.role, lines, fontSize, lineHeight, top: y });
    y += lines.length * lineHeight;
  });
  return { items, height: y, scale };
}

/** A CSS box-shadow ("0 18px 40px rgba(...)") as canvas shadow settings;
 *  null for anything else. */
export function parseShadow(shadow: string | undefined): { x: number; y: number; blur: number; color: string } | null {
  const match = /^\s*(-?[\d.]+)(?:px)?\s+(-?[\d.]+)(?:px)?\s+([\d.]+)(?:px)?\s+(.+?)\s*$/.exec(shadow ?? "");
  if (!match) return null;
  return { x: Number(match[1]), y: Number(match[2]), blur: Number(match[3]), color: match[4] };
}
