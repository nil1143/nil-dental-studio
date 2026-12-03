import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { SiteNav, SiteNavView } from "@/components/site-nav";
import { langIfOther, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { FEATURED_SERVICES, getServices } from "@/lib/services";

// No session read here, so every page keeps its prerendered shell; the services list is cached.
export async function SiteHeader({ locale, dict }: { locale: Locale; dict: Dictionary["common"] }) {
  const services = await getServices(locale);
  const nav = {
    locale,
    dict: dict.nav,
    bookVisit: dict.bookVisit,
    services: services.slice(0, FEATURED_SERVICES).map(({ slug, name, textLocale }) => ({ slug, name, lang: langIfOther(textLocale, locale) })),
  };
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur-md">
      <div className="shell flex h-16 items-center gap-6 md:h-20">
        <Link href={`/${locale}`} aria-label={dict.homeLink} className="shrink-0">
          <Logo dict={dict.logo} />
        </Link>
        <Suspense fallback={<SiteNavView {...nav} pathname="" />}>
          <SiteNav {...nav} />
        </Suspense>
      </div>
    </header>
  );
}
