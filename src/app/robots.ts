import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

/*
 * Pages that must stay out of search results say so themselves (`robots: { index: false }`); they are
 * not disallowed here, or crawlers could never read that noindex. The admin area is not named at all.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: new URL("/sitemap.xml", env.APP_URL).toString(),
  };
}
