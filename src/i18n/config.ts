export const locales = ["en", "pl"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

export const hasLocale = (value: string): value is Locale =>
  (locales as readonly string[]).includes(value);

// Each language's own name, the same in every locale (shown in the language switcher).
export const localeNames: Record<Locale, string> = { en: "English", pl: "Polski" };
