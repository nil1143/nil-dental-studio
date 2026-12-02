import { lang } from "next/root-params";
import { notFound } from "next/navigation";
import en from "./dictionaries/en.json";
import { hasLocale, type Locale } from "./config";

export type Dictionary = typeof en;

// English defines the shape. `satisfies` fails the build when pl lacks a key; dictionaries.test.ts
// also fails on keys only pl has, on array lengths and on mismatched {placeholders}.
const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  en: async () => en,
  pl: () => import("./dictionaries/pl.json").then((m) => m.default satisfies Dictionary),
};

// Server Components only: `lang()` does not work in Server Actions or Route Handlers.
export const getLocale = async (): Promise<Locale> => {
  const locale = await lang();
  if (!hasLocale(locale)) notFound();
  return locale;
};

export const getDictionary = async () => getDictionaryFor(await getLocale());

// Server Actions and Route Handlers: they receive the locale explicitly and validate it with hasLocale.
export const getDictionaryFor = (locale: Locale) => dictionaries[locale]();
