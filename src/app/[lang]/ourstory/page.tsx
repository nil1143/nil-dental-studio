import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SectionHeading } from "@/components/section-heading";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { localeAlternates } from "@/i18n/locale-paths";

export async function generateMetadata(): Promise<Metadata> {
  const [locale, { ourStory }] = await Promise.all([getLocale(), getDictionary()]);
  return {
    title: ourStory.metaTitle,
    description: ourStory.metaDescription,
    alternates: localeAlternates(locale, "/ourstory"),
  };
}

export default async function OurStoryPage() {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const page = dict.ourStory;
  return (
    <>
      <section aria-labelledby="story-title" className="pt-10 pb-(--section-space) md:pt-16">
        <div className="shell grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-16">
          <div className="lg:col-span-7">
            <SectionHeading as="h2" id="story-title" eyebrow={page.eyebrow} title={page.title} lead={page.lead} />
            <div className="measure mt-8 grid gap-5 border-t border-line pt-8 text-ink-muted">
              {page.story.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </div>
          <div className="media aspect-landscape lg:col-span-5 lg:aspect-portrait">
            <Image
              src="/placeholders/waiting-area.svg"
              alt={page.imageAlt}
              fill
              preload
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      <section aria-labelledby="principles-title" className="section bg-mist">
        <div className="shell">
          <SectionHeading id="principles-title" eyebrow={page.principles.eyebrow} title={page.principles.title} />
          <ul className="mt-12 grid gap-x-8 gap-y-10 md:grid-cols-3 lg:mt-16">
            {page.principles.items.map((item) => (
              <li key={item.title} className="border-t border-line-strong pt-5">
                <h3>{item.title}</h3>
                <p className="mt-2 text-small text-ink-muted">{item.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="story-cta-title" className="section">
        <div className="shell">
          <SectionHeading id="story-cta-title" eyebrow={page.cta.eyebrow} title={page.cta.title} lead={page.cta.lead} />
          <div className="mt-9 grid gap-3 sm:flex sm:flex-wrap">
            <Link href={`/${locale}/services`} className="btn btn-primary">
              {dict.common.bookVisit}
            </Link>
            <Link href={`/${locale}#visit`} className="btn btn-secondary">
              {page.cta.secondary}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
