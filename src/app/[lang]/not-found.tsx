import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeading } from "@/components/section-heading";
import { getDictionary, getLocale } from "@/i18n/dictionaries";

// Replaces Next's built-in 404 text, which is English only. notFound() anywhere under [lang] lands here.
export async function generateMetadata(): Promise<Metadata> {
  const { notFound } = await getDictionary();
  return { title: notFound.metaTitle };
}

export default async function NotFound() {
  const [locale, { notFound }] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <section aria-labelledby="not-found-title" className="pt-10 pb-(--section-space) md:pt-16">
      <div className="shell-narrow">
        <SectionHeading as="h1" id="not-found-title" eyebrow="404" title={notFound.title} lead={notFound.lead} />
        <Link href={`/${locale}`} className="btn btn-primary mt-9">
          {notFound.home}
        </Link>
      </div>
    </section>
  );
}
