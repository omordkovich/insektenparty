import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Owner's decision 2026-12-07: no long dashes (U+2013 en dash, U+2014 em dash) in any text, in any
// language - always the plain "-". Checks every source and message file, so
// a long dash can't sneak back in through a new text or translation.
const ROOT = process.cwd();
const DIRS = ["src", "messages"];
const EXTENSIONS = /\.(ts|tsx|mts|json|md|txt|css)$/;
const LONG_DASH = new RegExp(`[${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return EXTENSIONS.test(name) ? [path] : [];
  });
}

describe("long dashes", () => {
  it("appear in no text of any language", () => {
    const offenders = DIRS.flatMap((dir) => files(join(ROOT, dir)))
      .flatMap((path) =>
        readFileSync(path, "utf8")
          .split("\n")
          .map((line, index) => ({ line, at: `${relative(ROOT, path)}:${index + 1}` }))
          .filter(({ line }) => LONG_DASH.test(line)),
      )
      .map(({ at }) => at);
    expect(offenders).toEqual([]);
  });
});
