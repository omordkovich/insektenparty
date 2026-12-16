import { describe, expect, it } from "vitest";
import {
  CARD,
  type CardItem,
  type CardMeasure,
  CARD_WORDING_MAX_LENGTH,
  cardWordingDefaults,
  cardWordingStorageKey,
  invitationCardBlocks,
  invitationCardFileName,
  invitationCardLines,
  layoutInvitationCard,
  parseShadow,
} from "@/lib/invitation-card";
import { type InvitationFacts, parseStoredWording, type WordingKey } from "@/lib/invitation-text";

const facts: InvitationFacts = {
  title: "Sommerfest",
  dateLabel: "12.07.2027",
  timeLabel: "18:00",
  location: "Gartenweg 3",
  contactName: "Olga",
  url: "https://gastzilla.de/event/sommerfest",
  password: null,
  dateMode: "fixed",
};

const KEYS: WordingKey[] = ["greeting", "intro", "callToAction", "closing"];

describe("card wording defaults", () => {
  it("fit the card limits in every language", () => {
    for (const locale of ["de", "en", "ru"] as const) {
      const defaults = cardWordingDefaults(locale);
      for (const key of KEYS) expect(defaults[key].length).toBeLessThanOrEqual(CARD_WORDING_MAX_LENGTH[key]);
    }
  });

  it("are neutral German for one person or a group, for the code and the link alike", () => {
    expect(cardWordingDefaults("de")).toEqual({
      greeting: "Hallo!",
      intro: "Herzliche Einladung zu:",
      callToAction: "Hier zusagen und eintragen:",
      closing: "Ich freue mich!",
    });
  });

  it("has its own storage key per event", () => {
    expect(cardWordingStorageKey("abc")).toBe("gastzilla:invitation-card-wording:abc");
  });

  it("cuts old, too long wording to the card limits", () => {
    const wording = parseStoredWording(
      JSON.stringify({ intro: "x".repeat(300) }),
      cardWordingDefaults("de"),
      CARD_WORDING_MAX_LENGTH,
    );
    expect(wording.intro).toHaveLength(120);
  });
});

describe("invitationCardLines", () => {
  it("puts the code where the text has the link", () => {
    expect(invitationCardLines(facts, "de")).toEqual([
      { kind: "editable", key: "greeting" },
      { kind: "editable", key: "intro" },
      { kind: "fixed", text: "Sommerfest" },
      { kind: "fixed", text: "Wann: 12.07.2027, 18:00" },
      { kind: "fixed", text: "Wo: Gartenweg 3" },
      { kind: "editable", key: "callToAction" },
      { kind: "qr" },
      { kind: "editable", key: "closing" },
      { kind: "fixed", text: "Olga" },
    ]);
  });

  it("puts the password after the code when it is given", () => {
    const lines = invitationCardLines({ ...facts, password: "geheim123" }, "de");
    const qr = lines.findIndex((line) => line.kind === "qr");
    expect(lines[qr + 1]).toEqual({ kind: "fixed", text: "Passwort für die Event-Seite: geheim123" });
  });

  it("leaves out facts that are not filled in", () => {
    const lines = invitationCardLines({ ...facts, location: "", contactName: " " }, "de");
    expect(lines).not.toContainEqual(expect.objectContaining({ text: expect.stringMatching(/^Wo:/) }));
    expect(lines.at(-1)).toEqual({ kind: "editable", key: "closing" });
  });

  it("asks to vote via the code, not a link", () => {
    expect(invitationCardLines({ ...facts, dateMode: "poll" }, "de")).toContainEqual({
      kind: "fixed",
      text: "Wann: wird abgestimmt - bitte über den Code abstimmen",
    });
  });
});

describe("invitationCardBlocks", () => {
  const wording = cardWordingDefaults("de");

  it("shows the password right under the link when it is given", () => {
    const blocks = invitationCardBlocks({ ...facts, password: "geheim123" }, wording, "de");
    const qr = blocks.findIndex((block) => block.kind === "qr");
    expect(blocks[qr + 2]).toEqual({ kind: "text", role: "fact", text: "Passwort für die Event-Seite: geheim123" });
  });

  it("shows no password when there is none", () => {
    const blocks = invitationCardBlocks(facts, wording, "de");
    expect(JSON.stringify(blocks)).not.toContain("Passwort");
  });

  it("prints the link small right under the code", () => {
    const blocks = invitationCardBlocks(facts, wording, "de");
    const qr = blocks.findIndex((block) => block.kind === "qr");
    expect(blocks[qr + 1]).toEqual({ kind: "text", role: "small", text: "gastzilla.de/event/sommerfest" });
  });

  it("gives every line its role", () => {
    const blocks = invitationCardBlocks(facts, wording, "de");
    expect(blocks).toContainEqual({ kind: "text", role: "title", text: "Sommerfest" });
    expect(blocks).toContainEqual({ kind: "text", role: "fact", text: "Wo: Gartenweg 3" });
    expect(blocks).toContainEqual({ kind: "text", role: "wording", text: "Hallo!" });
    expect(blocks).toContainEqual({ kind: "text", role: "fact", text: "Olga" });
  });

  it("ends with the contact name - no 'Made with GASTZILLA'", () => {
    const blocks = invitationCardBlocks(facts, wording, "de");
    expect(blocks.at(-1)).toEqual({ kind: "text", role: "fact", text: "Olga" });
    expect(JSON.stringify(blocks)).not.toContain("GASTZILLA");
  });

  it("leaves out empty wording", () => {
    const blocks = invitationCardBlocks(facts, { ...wording, intro: "  " }, "de");
    expect(blocks).not.toContainEqual(expect.objectContaining({ role: "wording", text: "" }));
    expect(blocks.filter((block) => block.kind === "text" && block.role === "wording")).toHaveLength(3);
  });
});

describe("invitationCardFileName", () => {
  it("names the file after the event", () => {
    expect(invitationCardFileName("sommerfest")).toBe("gastzilla-einladung-sommerfest.png");
  });
});

describe("layoutInvitationCard", () => {
  // Wider than most real fonts, so the real card has room to spare.
  const measure: CardMeasure = (text, _role, fontSize) => text.length * fontSize * 0.55;
  const bottom = (item: CardItem) =>
    item.kind === "qr" ? item.top + item.size : item.top + item.lines.length * item.lineHeight;
  const longest = invitationCardBlocks(
    {
      ...facts,
      title: "Riesiges Sommerfest ".repeat(10).slice(0, 200),
      location: "Gartenweg 3, Hinterhof ".repeat(9).slice(0, 200),
      contactName: "Olga Mustermann",
    },
    {
      greeting: "g".repeat(40),
      intro: "Wort ".repeat(24),
      callToAction: "Wort ".repeat(24),
      closing: "Wort ".repeat(16),
    },
    "de",
  );

  it("centres short content at full size", () => {
    const { items, scale } = layoutInvitationCard(
      invitationCardBlocks(facts, cardWordingDefaults("de"), "de"),
      measure,
    );
    expect(scale).toBe(1);
    const top = items[0].top;
    const end = bottom(items.at(-1)!);
    expect(Math.abs(top - (CARD.height - end))).toBeLessThanOrEqual(1);
  });

  it("fits the longest wording and facts in the box on the card", () => {
    const { items, scale, box } = layoutInvitationCard(longest, measure);
    expect(box.y).toBeGreaterThanOrEqual(CARD.marginY);
    expect(box.y + box.height).toBeLessThanOrEqual(CARD.height - CARD.marginY);
    expect(items[0].top).toBeGreaterThanOrEqual(box.y + CARD.boxPadding);
    expect(bottom(items.at(-1)!)).toBeLessThanOrEqual(box.y + box.height - CARD.boxPadding);
    expect(scale).toBeGreaterThanOrEqual(0.7);
  });

  it("wraps the box tightly around the content, centred on the card", () => {
    const { items, box } = layoutInvitationCard(invitationCardBlocks(facts, cardWordingDefaults("de"), "de"), measure);
    expect(items[0].top).toBe(box.y + CARD.boxPadding);
    expect(bottom(items.at(-1)!)).toBeCloseTo(box.y + box.height - CARD.boxPadding, 5);
    expect(Math.abs(box.y - (CARD.height - box.y - box.height))).toBeLessThanOrEqual(1);
    expect(box.x).toBe(CARD.marginX);
    expect(box.x + box.width).toBe(CARD.width - CARD.marginX);
  });

  it("keeps every line inside the box", () => {
    const { items, column, box } = layoutInvitationCard(longest, measure);
    expect(column.x).toBe(box.x + CARD.boxPadding);
    expect(column.x + column.width).toBe(box.x + box.width - CARD.boxPadding);
    for (const item of items) {
      if (item.kind !== "text") continue;
      for (const line of item.lines) expect(measure(line, item.role, item.fontSize)).toBeLessThanOrEqual(column.width);
    }
  });

  it("cuts only the title, after three lines", () => {
    const blocks = invitationCardBlocks({ ...facts, title: "Fest ".repeat(80) }, cardWordingDefaults("de"), "de");
    const title = layoutInvitationCard(blocks, measure).items.find(
      (item) => item.kind === "text" && item.role === "title",
    );
    expect(title?.kind === "text" && title.lines).toHaveLength(3);
    expect(title?.kind === "text" && title.lines[2]).toMatch(/…$/);
  });

  it("fits even every fact at its 200-character limit in a wide font", () => {
    const wide: CardMeasure = (text, _role, fontSize) => text.length * fontSize * 0.7;
    const max = "Samstag oder Sonntag je nach Wetter ".repeat(6).slice(0, 200);
    const blocks = invitationCardBlocks(
      { ...facts, title: max, dateLabel: max, timeLabel: max, location: max, contactName: max },
      { greeting: "g".repeat(40), intro: "Wort ".repeat(24), callToAction: "Wort ".repeat(24), closing: "Wort ".repeat(16) },
      "de",
    );
    const { items, box } = layoutInvitationCard(blocks, wide);
    expect(bottom(items.at(-1)!)).toBeLessThanOrEqual(CARD.height - CARD.marginY - CARD.boxPadding);
    expect(box.y + box.height).toBeLessThanOrEqual(CARD.height - CARD.marginY);
  });

  it("keeps the code large enough to scan", () => {
    const qrItems = layoutInvitationCard(longest, measure).items.filter((item) => item.kind === "qr");
    expect(qrItems).toHaveLength(1);
    expect(qrItems[0].kind === "qr" && qrItems[0].size).toBeGreaterThanOrEqual(240);
  });

  it("draws the code at 320 px on a card with room to spare", () => {
    const qr = layoutInvitationCard(invitationCardBlocks(facts, cardWordingDefaults("de"), "de"), measure).items.find(
      (item) => item.kind === "qr",
    );
    expect(qr?.kind === "qr" && qr.size).toBe(320);
  });
});

describe("parseShadow", () => {
  it("reads the design's box-shadow", () => {
    expect(parseShadow("0 18px 40px rgba(36, 53, 40, 0.12)")).toEqual({
      x: 0,
      y: 18,
      blur: 40,
      color: "rgba(36, 53, 40, 0.12)",
    });
  });

  it("gives up on anything else", () => {
    expect(parseShadow("")).toBeNull();
    expect(parseShadow(undefined)).toBeNull();
    expect(parseShadow("none")).toBeNull();
  });
});
