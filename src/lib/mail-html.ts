import type { Locale } from "@/i18n/config";

// Building blocks of the HTML mails (feedback, purchases). Every value put
// into the HTML goes through escapeHtml.

export const GREEN = "#2f7d4a";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function button(href: string, label: string, color: string): string {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;background:${color};color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px;margin:4px 8px 4px 0">${escapeHtml(label)}</a>`;
}

// `lang`: the language the mail is written in (mail apps and screen readers).
export function layout(body: string, lang: Locale): string {
  return `<!doctype html><html lang="${lang}"><body style="margin:0;padding:24px;background:#f7f5ef;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#27272a"><table role="presentation" style="width:100%;max-width:560px;margin:0 auto;border-spacing:0;background:#ffffff;border-radius:16px"><tr><td style="padding:28px">${body}</td></tr></table></body></html>`;
}

export function paragraph(text: string, style = ""): string {
  return `<p style="margin:0 0 16px;line-height:1.5;${style}">${escapeHtml(text)}</p>`;
}
