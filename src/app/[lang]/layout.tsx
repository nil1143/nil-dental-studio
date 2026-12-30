import type { Metadata } from "next";
import { DM_Sans, Newsreader } from "next/font/google";
import { locales } from "@/i18n/config";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { env } from "@/lib/env";
import "../globals.css";

// latin-ext carries the Polish diacritics (ą ć ę ł ń ó ś ź ż).
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin", "latin-ext"],
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin", "latin-ext"],
});

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return {
    // Makes the pages' relative canonical and hreflang URLs absolute.
    metadataBase: new URL(env.APP_URL),
    title: dict.meta.title,
    description: dict.meta.description,
  };
}

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <html
      lang={locale}
      className={`${newsreader.variable} ${dmSans.variable} h-full antialiased`}
      // Next 16 keeps CSS smooth scrolling during route changes unless told otherwise; without this the
      // scroll to the top of a new page animates while it streams in and stops part-way down.
      data-scroll-behavior="smooth"
    >
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50"
        >
          {dict.a11y.skipToContent}
        </a>
        {/* Above the sticky header, so it scrolls away with the page. */}
        <p className="bg-mist px-(--gutter) py-2 text-center text-small text-ink-muted">{dict.common.demoNotice}</p>
        <SiteHeader locale={locale} dict={dict.common} />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter locale={locale} dict={dict.common} />
      </body>
    </html>
  );
}
