// The one piece of `qrcode` internals qr.ts uses (not in @types/qrcode).
declare module "qrcode/lib/core/alignment-pattern" {
  /** Centres [row, col] of a version's alignment patterns, those that
   *  overlap the finder patterns left out. */
  export function getPositions(version: number): [number, number][];
}
