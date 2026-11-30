import { describe, expect, it } from "vitest";
import { getTranslation, SUPPORTED_LANGUAGES, type Language } from "@/lib/i18n";

const languageCodes = SUPPORTED_LANGUAGES.map(({ code }) => code);

function collectCopy(value: unknown, path: string): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) => collectCopy(child, `${path}.${key}`));
  }
  throw new Error(`Expected display text at ${path}`);
}

function requiredCopy(language: Language) {
  const { roleLabels, ui } = getTranslation(language);
  return collectCopy({ roleLabels, ui }, language);
}

describe("i18n keys", () => {
  it.each(languageCodes)("covers the same nonblank playable role and interface copy in %s", (language) => {
    const entries = requiredCopy(language);
    const keys = (copy: [string, string][]) => copy.map(([path]) => path.slice(3)).sort();
    expect(keys(entries)).toEqual(keys(requiredCopy("en")));
    for (const [path, copy] of entries) expect(copy.trim(), path).not.toBe("");
  });
});
