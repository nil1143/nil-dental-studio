import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TimePicker } from "@/components/booking/time-picker";
import { SectionHeading } from "@/components/section-heading";
import type { Locale } from "@/i18n/config";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import { getBookableService, getBookableStarts } from "@/lib/appointments";
import { addClinicDays, isClinicDate, isoDayOfWeek, toClinicWallClock } from "@/lib/clinic-time";
import { formatClinicDate, formatClockTime, formatPrice } from "@/lib/format";
import { getService, getServiceSlugs } from "@/lib/services";
import { requireUser } from "@/lib/session";
import { getWorkingHours } from "@/lib/working-hours";

// How far ahead a patient can book online.
const BOOKING_WINDOW_DAYS = 14;

type Props = PageProps<"/[lang]/services/[slug]/book">;

// The shell is prerendered per active slug, like the service page; the slots stream in per request.
export async function generateStaticParams() {
  return (await getServiceSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [locale, { slug }, { booking }] = await Promise.all([getLocale(), params, getDictionary()]);
  const service = await getService(locale, slug);
  if (!service) return {};
  return { title: fill(booking.metaTitle, { name: service.name }), robots: { index: false } };
}

export default async function BookPage({ params, searchParams }: Props) {
  const [locale, { slug }, dict] = await Promise.all([getLocale(), params, getDictionary()]);
  const service = await getService(locale, slug);
  if (!service) notFound();
  const t = dict.booking;

  return (
    <section aria-labelledby="booking-title" className="pt-10 pb-(--section-space) md:pt-16">
      <div className="shell-narrow">
        <Link href={`/${locale}/services/${slug}`} className="link text-small text-ink-muted">
          <span aria-hidden="true">← </span>
          {fill(t.back, { name: service.name })}
        </Link>
        <div className="mt-10">
          <SectionHeading
            as="h1"
            id="booking-title"
            eyebrow={t.eyebrow}
            title={service.name}
            lead={fill(t.lead, { price: formatPrice(service.priceCents, locale) })}
          />
        </div>
        {/* Session and availability are per request and uncached, so they stream in here. */}
        <Suspense fallback={<p className="mt-10 text-ink-muted">{t.loading}</p>}>
          <BookingSlots locale={locale} slug={slug} searchParams={searchParams} dict={t} />
        </Suspense>
      </div>
    </section>
  );
}

async function BookingSlots({
  locale,
  slug,
  searchParams,
  dict,
}: {
  locale: Locale;
  slug: string;
  searchParams: Props["searchParams"];
  dict: Dictionary["booking"];
}) {
  await requireUser(locale, `/services/${slug}/book`);
  const [{ date: requested }, service, week] = await Promise.all([
    searchParams,
    getBookableService(slug),
    getWorkingHours(),
  ]);
  if (!service) return <p className="mt-10 text-ink-muted">{dict.errors.unavailable}</p>;

  const now = new Date();
  const today = toClinicWallClock(now).date;
  const days = Array.from({ length: BOOKING_WINDOW_DAYS }, (_, i) => {
    const date = addClinicDays(today, i);
    const hours = week.find((d) => d.dayOfWeek === isoDayOfWeek(date));
    return { date, open: Boolean(hours?.opens) };
  });
  const selected =
    (typeof requested === "string" && isClinicDate(requested) && days.find((d) => d.open && d.date === requested)) ||
    days.find((d) => d.open);
  if (!selected) return <p className="mt-10 text-ink-muted">{dict.noTimes}</p>;

  const starts = await getBookableStarts(service, selected.date, now);
  const slots = starts.map((start) => ({ startsAt: start.toISOString(), label: formatClockTime(start, locale) }));

  return (
    <div className="mt-10 grid gap-10">
      <nav aria-labelledby="booking-days">
        <h2 id="booking-days" className="label">
          {dict.daysLabel}
        </h2>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {days.map((day) => {
            const label = formatClinicDate(day.date, locale);
            if (!day.open) {
              return (
                <li key={day.date}>
                  <span aria-disabled="true" className="btn btn-secondary w-full px-3">
                    {label} · {dict.closed}
                  </span>
                </li>
              );
            }
            const current = day.date === selected.date;
            return (
              <li key={day.date}>
                <Link
                  href={`/${locale}/services/${slug}/book?date=${day.date}`}
                  aria-current={current ? "date" : undefined}
                  scroll={false}
                  className={`btn w-full px-3 ${current ? "btn-primary" : "btn-secondary"}`}
                >
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="card p-6 md:p-8">
        <TimePicker
          key={selected.date}
          locale={locale}
          slug={slug}
          heading={fill(dict.timesLabel, { date: formatClinicDate(selected.date, locale) })}
          slots={slots}
          dict={dict}
        />
      </div>
    </div>
  );
}
