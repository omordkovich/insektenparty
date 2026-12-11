import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/config";
import { LEGAL_INFO } from "@/lib/legal-info";
import { LEGAL_CONTENT } from "./index";

describe("imprint: tax details", () => {
  it("has the Wirtschafts-Identifikationsnummer in the BZSt format (DE + 9 digits + - + 5 digits)", () => {
    expect(LEGAL_INFO.businessId).toBe("DE434983435-00001");
    expect(LEGAL_INFO.businessId).toMatch(/^DE\d{9}-\d{5}$/);
  });

  it.each(LOCALES)("shows the Wirtschafts-Identifikationsnummer with its legal basis in %s", (locale) => {
    const html = renderToStaticMarkup(createElement(LEGAL_CONTENT.imprint[locale]));
    expect(html).toContain("DE434983435-00001");
    expect(html).toContain("§ 139c AO");
  });
});
