import { defaultLocale, locales, type Locale } from "./config";

/*
 * URLs of the same page in another locale. Pure and client-safe: the header's language switcher and
 * every page's hreflang alternates use it. Slugs are the same in every locale, so only the prefix changes.
 */

// "/en/services?x" → "/pl/services?x"; null when `path` is not inside `from`.
function swapPrefix(path: string, from: Locale, to: Locale): string | null {
  const prefix = `/${from}`;
  if (!path.startsWith(prefix)) return null;
  const rest = path.slice(prefix.length);
  if (rest !== "" && !"/?#".includes(rest[0])) return null;
  return `/${to}${rest}`;
}

/**
 * The current page (path + query + hash) in locale `to`. The query is kept, so booking state such as
 * `?date=…&start=…` survives; a `?next=` return path is moved to `to` as well, or sign-in would reject
 * it as belonging to another locale. A path outside `from` goes to `to`'s home page.
 */
export function switchLocale(url: string, from: Locale, to: Locale): string {
  const parsed = new URL(url, "http://local.invalid");
  const path = swapPrefix(parsed.pathname, from, to);
  if (path === null) return `/${to}`;
  const next = parsed.searchParams.get("next");
  const nextSwapped = next === null ? null : swapPrefix(next, from, to);
  if (nextSwapped !== null) parsed.searchParams.set("next", nextSwapped);
  return `${path}${parsed.search}${parsed.hash}`;
}

/**
 * Metadata `alternates` for a page at `path` (locale-less, "" for the home page): its canonical URL
 * plus one hreflang link per locale and x-default. Relative; the layout's metadataBase makes them absolute.
 */
export function localeAlternates(locale: Locale, path: "" | `/${string}`) {
  return {
    canonical: `/${locale}${path}`,
    languages: {
      ...Object.fromEntries(locales.map((l) => [l, `/${l}${path}`])),
      "x-default": `/${defaultLocale}${path}`,
    },
  };
}
