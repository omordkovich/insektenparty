import { describe, expect, it } from "vitest";
import { SPINNER_G } from "./logo-spinner";
import { buildQrCode } from "./qr";
import {
  QR_BLOB_REVOKE_MS,
  QR_INK,
  QR_MARGIN,
  QR_PAPER,
  qrColors,
  qrDotsPath,
  qrFileName,
  qrLogoBox,
  qrShareMethod,
  qrSvgMarkup,
  qrViewBoxSize,
  displayLink,
  wrapLink,
  wrapText,
} from "./qr-svg";

const URL_A = "https://gastzilla.de/event/anna-gartenparty-k7q2xm";

describe("buildQrCode", () => {
  it("gives the module grid of a whole QR version", () => {
    const qr = buildQrCode(URL_A);
    // Versions are 21, 25, 29, ... modules wide.
    expect((qr.count - 21) % 4).toBe(0);
    expect(qr.modules).toMatch(/^[01]+$/);
    expect(qr.modules.length).toBe(qr.count * qr.count);
    // Top-left finder pattern: seven dark modules in the first row.
    expect(qr.modules.slice(0, 7)).toBe("1111111");
  });

  it("uses the highest error correction, so the logo may cover the middle", () => {
    // 51 characters fit version 4 (33) at level M, but need version 6 (41) at H.
    expect(buildQrCode(URL_A).count).toBe(41);
  });

  it("is deterministic and depends on the URL", () => {
    expect(buildQrCode(URL_A)).toEqual(buildQrCode(URL_A));
    expect(buildQrCode(`${URL_A}x`).modules).not.toBe(buildQrCode(URL_A).modules);
  });

  it("names the alignment patterns, so they can be drawn solid", () => {
    // Version 6: one alignment pattern, centred at row/column 34.
    expect(buildQrCode(URL_A).alignments).toEqual([[34, 34]]);
  });

  it("copes with very long slugs", () => {
    const qr = buildQrCode(`https://gastzilla.de/event/${"a".repeat(300)}`);
    expect(qr.count).toBeGreaterThan(41);
  });
});

describe("qrLogoBox", () => {
  it.each([25, 41, 57])("is a centred odd square of at most 30%% of a %i-module code", (count) => {
    const box = qrLogoBox(count);
    expect(box.size % 2).toBe(1);
    expect(box.start * 2 + box.size).toBe(count);
    expect(box.size / count).toBeLessThanOrEqual(0.3);
  });
});

describe("qrDotsPath", () => {
  // 25 x 25, every module dark: shows what gets drawn where.
  const full = { count: 25, modules: "1".repeat(625), alignments: [[18, 18]] as [number, number][] };
  const path = qrDotsPath(full);
  // A dot's path starts at its left edge: M(x + 0.05) (y + 0.5).
  const dotAt = (row: number, col: number) => `M${col + QR_MARGIN + 0.05} ${row + QR_MARGIN + 0.5}a`;

  it("draws data modules as round dots", () => {
    expect(path).toContain(dotAt(8, 12));
  });

  it("leaves the logo square in the middle empty", () => {
    // 25 modules: a 5 x 5 square, rows and columns 10 to 14.
    expect(path).not.toContain(dotAt(12, 12));
    expect(path).not.toContain(dotAt(10, 10));
    expect(path).not.toContain(dotAt(14, 14));
    expect(path).toContain(dotAt(9, 12));
    expect(path).toContain(dotAt(15, 12));
  });

  it("draws the three finder patterns as rounded squares, not dots", () => {
    expect(path).not.toContain(dotAt(0, 0));
    expect(path).not.toContain(dotAt(24, 0));
    expect(path).toContain(`M${QR_MARGIN + 2} ${QR_MARGIN}h3`);
  });

  it("draws alignment patterns as rounded squares - scanners miss them as dots", () => {
    expect(path).not.toContain(dotAt(18, 18));
    expect(path).not.toContain(dotAt(16, 16));
    expect(path).toContain(`M${16 + QR_MARGIN + 1.5} ${16 + QR_MARGIN}h2`);
  });

  it("leaves out an alignment pattern under the G (version 7 and up have one in the middle)", () => {
    const withCentre = { ...full, alignments: [[12, 12], [18, 18]] as [number, number][] };
    expect(qrDotsPath(withCentre)).not.toContain(`M${10 + QR_MARGIN + 1.5} ${10 + QR_MARGIN}h2`);
    expect(qrDotsPath(withCentre)).toContain(`M${16 + QR_MARGIN + 1.5} ${16 + QR_MARGIN}h2`);
  });

  it("skips light modules", () => {
    expect(qrDotsPath({ count: 25, modules: "0".repeat(625), alignments: [] })).not.toContain("a0.45");
  });

  it("sizes the viewBox with the quiet zone", () => {
    expect(qrViewBoxSize(25)).toBe(25 + 2 * QR_MARGIN);
  });
});

describe("qrSvgMarkup", () => {
  it("is a standalone SVG of the given pixel size in the given colours", () => {
    const svg = qrSvgMarkup({ count: 25, modules: "1".repeat(625), alignments: [] }, { pixels: 512 });
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('width="512"');
    expect(svg).toContain(`viewBox="0 0 ${qrViewBoxSize(25)} ${qrViewBoxSize(25)}"`);
    expect(svg).toContain('fill-rule="evenodd"');
    expect(svg).toContain('fill="#1c1c1e"');
    expect(svg).toContain('fill="#ffffff"');
  });

  it("puts the GASTZILLA G in the middle", () => {
    const svg = qrSvgMarkup({ count: 25, modules: "0".repeat(625), alignments: [] }, { pixels: 512 });
    expect(svg).toContain(SPINNER_G.slice(0, 30));
  });
});

describe("qrShareMethod", () => {
  it("shares the picture where the browser can share files", () => {
    expect(qrShareMethod({ canShareFiles: true, canShareLink: true })).toBe("files");
  });

  it("shares the link where only links can be shared", () => {
    expect(qrShareMethod({ canShareFiles: false, canShareLink: true })).toBe("link");
  });

  it("falls back to the platform list without a share sheet", () => {
    expect(qrShareMethod({ canShareFiles: false, canShareLink: false })).toBe("dialog");
  });
});

describe("QR_BLOB_REVOKE_MS", () => {
  it("keeps a downloaded blob alive long enough for Safari's download prompt", () => {
    expect(QR_BLOB_REVOKE_MS).toBeGreaterThanOrEqual(40_000);
  });
});

describe("qrColors", () => {
  it("takes the colour of the \"Made with\" badge and the card colour", () => {
    const vars: Record<string, string> = { "--leaf-dark": " #fff3dc", "--surface-solid": "#2d2848 " };
    expect(qrColors((name) => vars[name] ?? "")).toEqual({ color: "#fff3dc", background: "#2d2848" });
  });

  it("falls back to dark on white when a design colour is missing", () => {
    expect(qrColors(() => "")).toEqual({ color: QR_INK, background: QR_PAPER });
  });
});

describe("wrapText", () => {
  // One unit per character keeps the widths easy to follow.
  const measure = (text: string) => text.length;

  it("breaks between words to fit the width", () => {
    expect(wrapText("Annas große Gartenparty", 12, measure, 3)).toEqual(["Annas große", "Gartenparty"]);
  });

  it("splits a single word that is too long", () => {
    expect(wrapText("Geburtstagsfeier", 6, measure, 3)).toEqual(["Geburt", "stagsf", "eier"]);
  });

  it("cuts after the last allowed line with an ellipsis", () => {
    expect(wrapText("eins zwei drei vier fünf", 9, measure, 2)).toEqual(["eins zwei", "drei vie…"]);
  });

  it("gives no lines for an empty title", () => {
    expect(wrapText("   ", 10, measure, 3)).toEqual([]);
  });
});

describe("displayLink", () => {
  it("drops the protocol", () => {
    expect(displayLink("https://gastzilla.de/event/anna-gartenparty-k7q2xm")).toBe(
      "gastzilla.de/event/anna-gartenparty-k7q2xm",
    );
  });
});

describe("wrapLink", () => {
  const measure = (text: string) => text.length;

  it("keeps a short link on one line", () => {
    expect(wrapLink("gastzilla.de/event/fest-k7", 40, measure)).toEqual(["gastzilla.de/event/fest-k7"]);
  });

  it("breaks after / and - and never cuts anything off", () => {
    const link = "gastzilla.de/event/annas-grosse-gartenparty-k7q2xm";
    const lines = wrapLink(link, 20, measure);
    expect(lines).toEqual(["gastzilla.de/event/", "annas-grosse-", "gartenparty-k7q2xm"]);
    expect(lines.join("")).toBe(link);
  });

  it("splits a part longer than a line by characters", () => {
    expect(wrapLink("abcdefghij", 4, measure)).toEqual(["abcd", "efgh", "ij"]);
  });
});

describe("qrFileName", () => {
  it("names the PNG after the event", () => {
    expect(qrFileName("anna-gartenparty-k7q2xm")).toBe("gastzilla-qr-anna-gartenparty-k7q2xm.png");
  });
});
