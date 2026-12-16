import QRCode from "qrcode";
import { getPositions } from "qrcode/lib/core/alignment-pattern";
import type { QrCode } from "./qr-svg";

// Server-only: builds the QR code of an event link (Footer, a server
// component). Client components get the module grid as a prop and draw it
// with qr-svg.ts, so `qrcode` never ships to the browser.

export function buildQrCode(text: string): QrCode {
  // Level H (30% recoverable): the design's logo covers the middle.
  const { modules, version } = QRCode.create(text, { errorCorrectionLevel: "H" });
  let bits = "";
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) bits += modules.get(row, col) ? "1" : "0";
  }
  return { count: modules.size, modules: bits, alignments: getPositions(version) };
}
