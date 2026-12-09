import { createElement, Fragment, isValidElement, type ReactNode } from "react";
import { LEGAL_CONTENT } from "@/components/legal";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/config";
import { LEGAL_DOCUMENTS } from "@/lib/legal-documents";
import { escapeHtml } from "@/lib/mail-html";

// AGB and Widerrufsbelehrung as HTML files for the order confirmation,
// rendered from the same components as the pages. The German text is
// binding and always attached; en/ru get their translation as well.

type AttachedDocument = "terms" | "withdrawal";

const DOCUMENTS: readonly AttachedDocument[] = ["terms", "withdrawal"];

const FILE_NAMES: Record<Locale, Record<AttachedDocument, string>> = {
  de: { terms: "AGB.html", withdrawal: "Widerrufsbelehrung.html" },
  en: { terms: "Terms-en.html", withdrawal: "Withdrawal-en.html" },
  ru: { terms: "Terms-ru.html", withdrawal: "Withdrawal-ru.html" },
};

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const ATTRIBUTE_NAMES: Record<string, string> = { className: "class", htmlFor: "for" };

// Escapes like React does for text and attribute values.
function escapeMarkup(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

// Same output as renderToStaticMarkup for the plain components of the legal
// texts (host elements, function components without hooks, fragments).
// react-dom/server can't be used here: under the "react-server" condition
// (route handlers, server components) it throws on import. Anything else
// throws, so a legal text using it fails the tests instead of being cut.
export function staticMarkup(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number" || typeof node === "bigint") {
    return escapeMarkup(String(node));
  }
  if (Array.isArray(node)) return node.map(staticMarkup).join("");
  if (!isValidElement(node)) throw new Error("Unsupported node in a legal text");

  const { type } = node;
  const props = node.props as Record<string, unknown> & { children?: ReactNode };
  if (type === Fragment) return staticMarkup(props.children);
  if (typeof type === "function") return staticMarkup((type as (props: unknown) => ReactNode)(props));
  if (typeof type !== "string") throw new Error("Unsupported element in a legal text");

  let attributes = "";
  for (const [name, value] of Object.entries(props)) {
    if (name === "children" || value === null || value === undefined || value === false) continue;
    if (typeof value === "object" || typeof value === "function") {
      throw new Error(`Unsupported attribute "${name}" in a legal text`);
    }
    attributes += ` ${ATTRIBUTE_NAMES[name] ?? name}="${value === true ? "" : escapeMarkup(String(value))}"`;
  }
  if (VOID_TAGS.has(type)) return `<${type}${attributes}/>`;
  return `<${type}${attributes}>${staticMarkup(props.children)}</${type}>`;
}

function renderDocument(document: AttachedDocument, locale: Locale): string {
  const title = escapeHtml(LEGAL_DOCUMENTS[document].title[locale]);
  const body = staticMarkup(createElement(LEGAL_CONTENT[document][locale]));
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><title>${title}</title></head><body style="max-width:720px;margin:0 auto;padding:24px;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;line-height:1.5;color:#27272a"><h1>${title}</h1>${body}</body></html>`;
}

export function legalAttachments(locale: Locale): { filename: string; content: string; contentType: "text/html" }[] {
  const locales: Locale[] = locale === DEFAULT_LOCALE ? [DEFAULT_LOCALE] : [DEFAULT_LOCALE, locale];
  return locales.flatMap((language) =>
    DOCUMENTS.map((document) => ({
      filename: FILE_NAMES[language][document],
      content: renderDocument(document, language),
      contentType: "text/html" as const,
    })),
  );
}
