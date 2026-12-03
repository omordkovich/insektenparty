// "Per E-Mail senden" in the help chat: a mailto: link that opens the
// visitor's own mail program, addressed to us and prefilled with the
// question. Nothing is sent by our server.
export const HELP_EMAIL = "info@gastzilla.de";

type HelpMail = { subject: string; text: string; languageLine: string };

// encodeURIComponent (not URLSearchParams): spaces must become %20 - many
// mail programs show a "+" literally.
export function helpMailHref({ subject, text, languageLine }: HelpMail): string {
  const body = `${text}\n\n${languageLine}`;
  return `mailto:${HELP_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

// "Text kopieren" for visitors without a mail program.
export function helpMailCopyText({ subject, text }: Pick<HelpMail, "subject" | "text">): string {
  return `${subject}\n\n${text}`;
}
