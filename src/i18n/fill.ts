import type { Locale } from "./config";

type Values = Record<string, string | number>;

// `{count, plural, one {# visit} other {# visits}}`: an ICU-style plural. Branches are named by
// Intl.PluralRules categories (Polish needs one/few/many/other, English one/other), `other` is
// required as the fallback, and `#` in the chosen branch becomes the number.
const PLURAL = /\{(\w+), plural,((?:\s*\w+\s*\{[^{}]*\})+)\s*\}/g;
const BRANCH = /(\w+)\s*\{([^{}]*)\}/g;

/**
 * Replace `{name}` placeholders in a dictionary string, and resolve plural blocks. A string with a
 * plural needs `locale` (plural rules differ by language) and a number for its variable.
 */
export function fill(template: string, values: Values, locale?: Locale): string {
  const withPlurals = template.replace(PLURAL, (_match, key: string, body: string) => {
    const count = values[key];
    if (typeof count !== "number") throw new Error(`fill: plural {${key}} needs a number`);
    if (!locale) throw new Error(`fill: plural {${key}} needs a locale`);
    const branches = new Map([...body.matchAll(BRANCH)].map(([, category, text]) => [category, text]));
    const text = branches.get(new Intl.PluralRules(locale).select(count)) ?? branches.get("other");
    if (text === undefined) throw new Error(`fill: plural {${key}} has no "other" branch`);
    return text.replaceAll("#", count.toLocaleString(locale));
  });
  return withPlurals.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}
