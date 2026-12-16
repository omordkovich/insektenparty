import { describe, expect, it } from "vitest";
import {
  buildInvitationText,
  wordingDefaults,
  fixedDateFacts,
  type InvitationFacts,
  parseStoredWording,
  WORDING_MAX_LENGTH,
  whenText,
  wordingStorageKey,
} from "@/lib/invitation-text";

const facts: InvitationFacts = {
  title: "Sommerfest bei Familie Müller",
  dateLabel: "Samstag, 12. Juli 2026",
  timeLabel: "15:00 - 20:00 Uhr",
  location: "Gartenstraße 5, Köln",
  contactName: "Anna Müller",
  url: "https://gastzilla.de/event/abc123",
  password: null,
  dateMode: "fixed",
};

describe("buildInvitationText", () => {
  it("composes the default wording around the event facts", () => {
    expect(buildInvitationText(facts, wordingDefaults("de").invitation, "de")).toBe(
      [
        "Hallo zusammen,",
        "ich lade euch herzlich ein:",
        "Sommerfest bei Familie Müller",
        "Wann: Samstag, 12. Juli 2026, 15:00 - 20:00 Uhr",
        "Wo: Gartenstraße 5, Köln",
        "Bitte sagt über diesen Link zu und tragt euch ein:",
        "https://gastzilla.de/event/abc123",
        "Ich freue mich auf euch!",
        "Anna Müller",
      ].join("\n"),
    );
  });

  it("leaves out event facts that are not filled in", () => {
    const text = buildInvitationText(
      { ...facts, title: " ", timeLabel: "", location: "", contactName: "" },
      wordingDefaults("de").invitation,
      "de",
    );
    expect(text).toBe(
      [
        "Hallo zusammen,",
        "ich lade euch herzlich ein:",
        "Wann: Samstag, 12. Juli 2026",
        "Bitte sagt über diesen Link zu und tragt euch ein:",
        "https://gastzilla.de/event/abc123",
        "Ich freue mich auf euch!",
      ].join("\n"),
    );
  });

  it("shows only the time when there is no date", () => {
    const text = buildInvitationText({ ...facts, dateLabel: "" }, wordingDefaults("de").invitation, "de");
    expect(text).toContain("Wann: 15:00 - 20:00 Uhr");
  });

  it("uses the owner's wording and drops emptied lines", () => {
    const text = buildInvitationText(facts, {
      greeting: "  Liebe Nachbarn,  ",
      intro: "",
      callToAction: "Hier eintragen:",
      closing: "Bis bald!\nEure Annas",
    }, "de");
    expect(text.split("\n")).toEqual([
      "Liebe Nachbarn,",
      "Sommerfest bei Familie Müller",
      "Wann: Samstag, 12. Juli 2026, 15:00 - 20:00 Uhr",
      "Wo: Gartenstraße 5, Köln",
      "Hier eintragen:",
      "https://gastzilla.de/event/abc123",
      "Bis bald!",
      "Eure Annas",
      "Anna Müller",
    ]);
  });

  it("always contains the invitation link", () => {
    const empty = { greeting: "", intro: "", callToAction: "", closing: "" };
    expect(buildInvitationText(facts, empty, "de")).toContain(facts.url);
  });
});

describe("parseStoredWording", () => {
  it("falls back to the defaults for missing or broken data", () => {
    expect(parseStoredWording(null)).toEqual(wordingDefaults("de").invitation);
    expect(parseStoredWording("not json")).toEqual(wordingDefaults("de").invitation);
    expect(parseStoredWording("[1,2]")).toEqual(wordingDefaults("de").invitation);
  });

  it("keeps stored strings and fills the rest from the defaults", () => {
    expect(parseStoredWording(JSON.stringify({ greeting: "Moin,", intro: 42 }))).toEqual({
      ...wordingDefaults("de").invitation,
      greeting: "Moin,",
    });
  });
});

describe("invitation text for a password-protected event", () => {
  it("adds the password right after the link", () => {
    const lines = buildInvitationText({ ...facts, password: "Sommer" }, wordingDefaults("de").invitation, "de").split("\n");
    const linkIndex = lines.indexOf("https://gastzilla.de/event/abc123");
    expect(lines[linkIndex + 1]).toBe("Passwort für die Event-Seite: Sommer");
  });

  it("has no password line for an open event", () => {
    expect(buildInvitationText(facts, wordingDefaults("de").invitation, "de")).not.toContain("Passwort");
  });
});

describe("invitation text while the date is open", () => {
  it("says the date follows", () => {
    expect(buildInvitationText({ ...facts, dateMode: "unknown" }, wordingDefaults("de").invitation, "de")).toContain("Wann: Termin folgt");
  });

  it("asks to vote during a poll", () => {
    const text = buildInvitationText({ ...facts, dateMode: "poll" }, wordingDefaults("de").invitation, "de");
    expect(text).toContain("Wann: wird abgestimmt - bitte stimmt über den Link ab");
    expect(text).not.toContain("Samstag");
  });
});

describe("message after fixing the date", () => {
  const base = {
    title: "Sommerfest",
    location: "Garten",
    contactName: "Anna",
    url: "https://gastzilla.de/event/abc123",
    password: null,
  };

  it("takes date and time from the chosen proposal", () => {
    expect(fixedDateFacts(base, { date: "2026-07-11", startTime: "15:00", endTime: "18:00" }, "de")).toEqual({
      ...base,
      dateMode: "fixed",
      dateLabel: "Samstag, 11. Juli 2026",
      timeLabel: "15:00 - 18:00 Uhr",
    });
    expect(fixedDateFacts(base, { date: "2026-07-11", startTime: null, endTime: null }, "de").timeLabel).toBe("");
  });

  it("tells the guests about the date and asks them to complete their entries", () => {
    const text = buildInvitationText(
      fixedDateFacts(base, { date: "2026-07-11", startTime: "15:00", endTime: null }, "de"),
      wordingDefaults("de").dateFixed,
      "de",
    );
    expect(text).toBe(
      [
        "Hallo zusammen,",
        "nach der Abstimmung haben wir uns gemeinsam für diesen Termin entschieden:",
        "Sommerfest",
        "Wann: Samstag, 11. Juli 2026, ab 15:00 Uhr",
        "Wo: Garten",
        "Bitte vervollständigt eure Angaben in der Gästeliste - z. B. Ankunftszeit, Begleitung oder Mitbringsel:",
        "https://gastzilla.de/event/abc123",
        "Ich freue mich auf euch!",
        "Anna",
      ].join("\n"),
    );
  });

  it("stores its wording separately and falls back to its own defaults", () => {
    expect(wordingStorageKey("e1", "dateFixed")).not.toBe(wordingStorageKey("e1"));
    expect(parseStoredWording(null, wordingDefaults("de").dateFixed)).toEqual(wordingDefaults("de").dateFixed);
    expect(parseStoredWording(JSON.stringify({ greeting: "Moin," }), wordingDefaults("de").dateFixed)).toEqual({
      ...wordingDefaults("de").dateFixed,
      greeting: "Moin,",
    });
  });
});

describe("wording length", () => {
  it("cuts stored texts to the allowed length", () => {
    const long = "x".repeat(1000);
    const wording = parseStoredWording(JSON.stringify({ greeting: long, intro: long, callToAction: long, closing: long }));
    expect(wording.greeting).toHaveLength(WORDING_MAX_LENGTH.greeting);
    expect(wording.intro).toHaveLength(WORDING_MAX_LENGTH.intro);
    expect(wording.callToAction).toHaveLength(WORDING_MAX_LENGTH.callToAction);
    expect(wording.closing).toHaveLength(WORDING_MAX_LENGTH.closing);
  });

  it("leaves room for every default text", () => {
    for (const defaults of [wordingDefaults("de").invitation, wordingDefaults("de").dateFixed]) {
      for (const key of Object.keys(WORDING_MAX_LENGTH) as (keyof typeof WORDING_MAX_LENGTH)[]) {
        expect(defaults[key].length).toBeLessThanOrEqual(WORDING_MAX_LENGTH[key]);
      }
    }
  });
});

describe("invitation text in English", () => {
  it("has English default wording", () => {
    expect(wordingDefaults("en").invitation.greeting).toBe("Hi everyone,");
    expect(wordingDefaults("de").invitation.greeting).toBe("Hallo zusammen,");
  });

  it("labels the fixed facts in English", () => {
    const text = buildInvitationText({ ...facts, password: "Summer" }, wordingDefaults("en").invitation, "en");
    expect(text).toContain("When: Samstag, 12. Juli 2026, 15:00 - 20:00 Uhr");
    expect(text).toContain(`Where: ${facts.location}`);
    expect(text).toContain("Password for the event page: Summer");
  });

  it("says the date follows", () => {
    const text = buildInvitationText({ ...facts, dateMode: "unknown" }, wordingDefaults("en").invitation, "en");
    expect(text).toContain("When: date to follow");
  });
});

describe("parseStoredWording with other limits", () => {
  it("cuts to the limits it is given", () => {
    const limits = { greeting: 40, intro: 120, callToAction: 120, closing: 80 };
    const wording = parseStoredWording(
      JSON.stringify({ greeting: "x".repeat(100) }),
      wordingDefaults("de").invitation,
      limits,
    );
    expect(wording.greeting).toHaveLength(40);
  });
});

describe("whenText", () => {
  it("joins date and time of a fixed date", () => {
    expect(whenText({ dateMode: "fixed", dateLabel: "12.07.2027", timeLabel: "18:00" }, "de")).toBe(
      "12.07.2027, 18:00",
    );
  });

  it("says the date follows", () => {
    expect(whenText({ dateMode: "unknown", dateLabel: "", timeLabel: "" }, "de")).toBe("Termin folgt");
  });

  it("takes another voting label", () => {
    expect(whenText({ dateMode: "poll", dateLabel: "", timeLabel: "" }, "de", "X")).toBe("X");
  });

  it("is empty for a fixed date without labels", () => {
    expect(whenText({ dateMode: "fixed", dateLabel: "", timeLabel: "" }, "de")).toBe("");
  });
});
