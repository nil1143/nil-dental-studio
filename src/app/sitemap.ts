import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { localeAlternates } from "@/i18n/locale-paths";
import { env } from "@/lib/env";
import { getServiceSlugs } from "@/lib/services";

/*
 * The indexable pages, once per locale, each with its hreflang alternates (the same ones the pages'
 * own metadata declares). Signed-in, booking and auth pages are noindex and left out.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const slugs = await getServiceSlugs();
  const paths: ("" | `/${string}`)[] = ["", "/services", "/ourstory", ...slugs.map((slug) => `/services/${slug}` as const)];
  const absolute = (path: string) => new URL(path, env.APP_URL).toString();

  return paths.flatMap((path) =>
    locales.map((locale) => {
      const { canonical, languages } = localeAlternates(locale, path);
      return {
        url: absolute(canonical),
        alternates: {
          languages: Object.fromEntries(Object.entries(languages).map(([lang, href]) => [lang, absolute(href)])),
        },
      };
    }),
  );
}
