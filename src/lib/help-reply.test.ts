import { describe, expect, it } from "vitest";
import { helpReplyView } from "./help-reply";

describe("helpReplyView", () => {
  it.each([
    [200, { canHelp: true, answer: "A" }, { kind: "answer", answer: "A" }],
    [200, { canHelp: false, reason: "limit" }, { kind: "mail", reason: "limit" }],
    [200, { canHelp: false, reason: "unknown" }, { kind: "mail", reason: "unknown" }],
    [200, { canHelp: false, reason: "unavailable" }, { kind: "mail", reason: "unavailable" }],
    [200, { canHelp: false, reason: "whatever" }, { kind: "mail", reason: "error" }],
    [200, { canHelp: true, answer: "" }, { kind: "mail", reason: "error" }],
    [401, { error: "…" }, { kind: "mail", reason: "signedOut" }],
    [500, null, { kind: "mail", reason: "error" }],
    [400, { error: "…" }, { kind: "mail", reason: "error" }],
  ])("maps %i %j", (status, body, view) => {
    expect(helpReplyView(status, body)).toEqual(view);
  });
});
