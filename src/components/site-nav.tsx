"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type FocusEvent } from "react";
import { localeNames, locales, type Locale } from "@/i18n/config";
import { switchLocale } from "@/i18n/locale-paths";
import type { Dictionary } from "@/i18n/dictionaries";

// `lang` is set when the name fell back to another locale's text.
type NavService = { slug: string; name: string; lang?: Locale };

type SiteNavProps = {
  locale: Locale;
  dict: Dictionary["common"]["nav"];
  bookVisit: string;
  services: NavService[];
};

/*
 * Header navigation. From lg: inline links with a Services dropdown (hover, click or keyboard).
 * Below lg: a menu button that opens a panel under the header. Both close on Escape and on navigation.
 */
export function SiteNav(props: SiteNavProps) {
  return <SiteNavView {...props} pathname={usePathname()} />;
}

/**
 * The nav for a known pathname (marks the current link). With Cache Components, `usePathname`
 * suspends on routes whose params are only known at request time, so the header renders this with
 * an empty pathname as SiteNav's Suspense fallback: the same nav, minus the current-page highlight.
 */
export function SiteNavView({ locale, dict, bookVisit, services, pathname }: SiteNavProps & { pathname: string }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [shownPath, setShownPath] = useState(pathname);
  const servicesButton = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const servicesId = useId();
  const menuId = useId();

  // A completed navigation (from any link, not only these) closes whatever was open.
  if (pathname !== shownPath) {
    setShownPath(pathname);
    setMenuOpen(false);
    setServicesOpen(false);
  }

  useEffect(() => {
    if (!menuOpen && !servicesOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (servicesOpen) servicesButton.current?.focus();
      else menuButton.current?.focus();
      setServicesOpen(false);
      setMenuOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen, servicesOpen]);

  // Hash links (Contact) and links to the current page do not change the pathname, so close on click too.
  const close = () => {
    setMenuOpen(false);
    setServicesOpen(false);
  };

  const closeOnFocusOut = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setServicesOpen(false);
  };

  const href = {
    ourStory: `/${locale}/ourstory`,
    services: `/${locale}/services`,
    contact: `/${locale}#visit`,
    account: `/${locale}/account`,
  };
  const current = (path: string) => (pathname === path ? "page" : undefined);
  const serviceLinks = [
    { href: href.services, label: dict.allServices, lang: undefined },
    ...services.map((s) => ({ href: `${href.services}/${s.slug}`, label: s.name, lang: s.lang })),
  ];

  return (
    <>
      <nav aria-label={dict.label} className="hidden flex-1 items-center justify-center gap-10 lg:flex">
        <Link href={href.ourStory} aria-current={current(href.ourStory)} className="nav-link">
          {dict.ourStory}
        </Link>
        <div
          className="relative"
          onMouseEnter={() => setServicesOpen(true)}
          onMouseLeave={() => setServicesOpen(false)}
          onBlur={closeOnFocusOut}
        >
          <button
            ref={servicesButton}
            type="button"
            aria-expanded={servicesOpen}
            aria-controls={servicesId}
            aria-current={pathname.startsWith(href.services) ? "true" : undefined}
            onClick={() => setServicesOpen((open) => !open)}
            className="nav-link inline-flex min-h-11 items-center gap-1.5"
          >
            {dict.services}
            <Chevron open={servicesOpen} />
          </button>
          {/* pt bridges the gap to the button, so moving the pointer down keeps the menu open. */}
          <div id={servicesId} hidden={!servicesOpen} className="absolute top-full left-1/2 -translate-x-1/2 pt-2">
            <ul className="card min-w-64 py-3 shadow-soft">
              {serviceLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    lang={link.lang}
                    aria-current={current(link.href)}
                    onClick={close}
                    className="nav-link block px-6 py-3 whitespace-nowrap"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <Link href={href.contact} onClick={close} className="nav-link">
          {dict.contact}
        </Link>
      </nav>

      <div className="ml-auto flex items-center gap-2 lg:ml-0 lg:gap-6">
        <LocaleSwitch locale={locale} pathname={pathname} label={dict.language} />
        {/* Static link: signed-out visitors are sent on to sign-in. */}
        <Link
          href={href.account}
          aria-current={current(href.account)}
          className="nav-link hidden min-h-11 items-center gap-2 lg:inline-flex"
        >
          <AccountIcon />
          {dict.account}
        </Link>
        <Link href={href.services} className="btn btn-primary hidden uppercase sm:inline-flex">
          {bookVisit}
        </Link>
        <button
          ref={menuButton}
          type="button"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          aria-label={menuOpen ? dict.closeMenu : dict.openMenu}
          onClick={() => setMenuOpen((open) => !open)}
          className="-mr-2.5 inline-flex size-11 items-center justify-center text-ink lg:hidden"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            {menuOpen ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      <div
        id={menuId}
        hidden={!menuOpen}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-line bg-paper shadow-soft lg:hidden"
      >
        <nav aria-label={dict.label} className="shell pt-2 pb-8">
          <ul className="divide-y divide-line">
            <li>
              <Link href={href.ourStory} aria-current={current(href.ourStory)} onClick={close} className="nav-link flex min-h-14 items-center">
                {dict.ourStory}
              </Link>
            </li>
            <li className="py-4">
              <p className="label">{dict.services}</p>
              <ul className="mt-1">
                {serviceLinks.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      lang={link.lang}
                      aria-current={current(link.href)}
                      onClick={close}
                      className="nav-link flex min-h-11 items-center pl-4"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
            <li>
              <Link href={href.contact} onClick={close} className="nav-link flex min-h-14 items-center">
                {dict.contact}
              </Link>
            </li>
            <li>
              <Link href={href.account} aria-current={current(href.account)} onClick={close} className="nav-link flex min-h-14 items-center gap-2">
                <AccountIcon />
                {dict.account}
              </Link>
            </li>
          </ul>
          <Link href={href.services} onClick={close} className="btn btn-primary mt-6 w-full uppercase">
            {bookVisit}
          </Link>
        </nav>
      </div>
    </>
  );
}

/*
 * EN / PL: the same page in the other locale. The href comes from the pathname (so it works before
 * hydration and without JS); on click it is rebuilt from the live URL, which also carries the query
 * (booking day and time, ?next=) and the hash. Another root layout means a full load, so a plain <a>.
 */
function LocaleSwitch({ locale, pathname, label }: { locale: Locale; pathname: string; label: string }) {
  return (
    <ul aria-label={label} className="flex items-center">
      {locales.map((target, index) => {
        const name = (
          <>
            <span aria-hidden="true">{target}</span>
            <span className="sr-only">{localeNames[target]}</span>
          </>
        );
        return (
          <li key={target} lang={target} className="flex items-center">
            {index > 0 && (
              <span aria-hidden="true" className="text-ink-muted">
                /
              </span>
            )}
            {target === locale ? (
              <span aria-current="true" className="nav-link inline-flex min-h-11 items-center px-1.5">
                {name}
              </span>
            ) : (
              <a
                href={switchLocale(pathname || `/${locale}`, locale, target)}
                hrefLang={target}
                onClick={(event) => {
                  const { pathname, search, hash } = window.location;
                  event.currentTarget.href = switchLocale(pathname + search + hash, locale, target);
                }}
                className="nav-link inline-flex min-h-11 items-center px-1.5"
              >
                {name}
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className={`size-3.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m4 6 4 4 4-4" />
    </svg>
  );
}

function AccountIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <circle cx="12" cy="8.5" r="3.75" />
      <path d="M4.75 19.5c1.2-3.3 4-5 7.25-5s6.05 1.7 7.25 5" />
    </svg>
  );
}
