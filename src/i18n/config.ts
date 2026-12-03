export const locales = ["en", "pl"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

export const hasLocale = (value: string): value is Locale =>
  (locales as readonly string[]).includes(value);

// Each language's own name, the same in every locale (shown in the language switcher).
export const localeNames: Record<Locale, string> = { en: "English", pl: "Polski" };

/**
 * `lang` attribute for text written in `text` shown on a `page`-locale page: undefined when they match,
 * the text's locale when it is a fallback (a service with no row in the page's locale reads as English).
 */
export const langIfOther = (text: Locale, page: Locale): Locale | undefined => (text === page ? undefined : text);
