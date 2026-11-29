import Link from "next/link";
import { Logo } from "@/components/logo";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { sampleContact } from "@/lib/sample-clinic";

export function SiteFooter({ locale, dict }: { locale: Locale; dict: Dictionary["common"] }) {
  const { footer, nav } = dict;
  const links = [
    { href: `/${locale}/ourstory`, label: nav.ourStory },
    { href: `/${locale}/services`, label: nav.allServices },
    { href: `/${locale}#visit`, label: footer.openingHours },
    { href: `/${locale}/account`, label: nav.account },
  ];
  return (
    <footer className="border-t border-line">
      <div className="shell grid gap-10 py-14 sm:grid-cols-2 md:py-16 lg:grid-cols-12">
        <div className="sm:col-span-2 lg:col-span-6">
          <Link href={`/${locale}`} aria-label={dict.homeLink} className="inline-block">
            <Logo dict={dict.logo} />
          </Link>
          <p className="mt-5 max-w-xs text-small text-ink-muted">{footer.tagline}</p>
        </div>
        <nav aria-label={footer.navLabel} className="lg:col-span-3">
          <h2 className="label">{footer.clinicTitle}</h2>
          <ul className="mt-4 grid gap-3 text-small">
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="link">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="lg:col-span-3">
          <h2 className="label">{footer.contactTitle}</h2>
          <address className="mt-4 grid gap-3 text-small not-italic">
            <p>
              {sampleContact.street}
              <br />
              {sampleContact.city}
            </p>
            <a href={sampleContact.phoneHref} className="link w-fit whitespace-nowrap">
              {sampleContact.phone}
            </a>
            <a href={`mailto:${sampleContact.email}`} className="link w-fit">
              {sampleContact.email}
            </a>
          </address>
        </div>
      </div>
      <div className="shell">
        <div className="flex flex-col gap-2 border-t border-line py-6 text-small text-ink-muted sm:flex-row sm:justify-between">
          <p>{footer.copyright}</p>
          <p>{footer.payments}</p>
        </div>
      </div>
    </footer>
  );
}
