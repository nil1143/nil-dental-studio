import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TimePicker, type Period } from "@/components/booking/time-picker";
import { SectionHeading } from "@/components/section-heading";
import { langIfOther, type Locale } from "@/i18n/config";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import { getBookableService, getBookableStarts } from "@/lib/appointments";
import { BOOKING_WINDOW_DAYS } from "@/lib/availability";
import { addClinicDays, isClinicDate, isoDayOfWeek, toClinicWallClock } from "@/lib/clinic-time";
import { formatClinicDate, formatClinicDateParts, formatClockTime, formatPrice } from "@/lib/format";
import { getService, getServiceSlugs } from "@/lib/services";
import { requireUser } from "@/lib/session";
import { getWorkingHours } from "@/lib/working-hours";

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
      <div className="shell">
        <Link href={`/${locale}/services/${slug}`} className="link text-small text-ink-muted">
          <span aria-hidden="true">← </span>
          {fill(t.back, { name: service.name })}
        </Link>
        <div className="mt-10">
          <SectionHeading
            as="h1"
            id="booking-title"
            eyebrow={t.eyebrow} title={service.name}
            titleLang={langIfOther(service.textLocale, locale)}
            lead={t.lead}
          />
        </div>
        {/* Session and availability are per request and uncached, so they stream in here. */}
        <Suspense fallback={<p className="mt-10 text-ink-muted">{t.loading}</p>}>
          <BookingSlots
            locale={locale}
            slug={slug}
            searchParams={searchParams}
            serviceName={service.name}
            durationFormat={dict.services.duration}
            dict={t}
          />
        </Suspense>
      </div>
    </section>
  );
}

async function BookingSlots({
  locale,
  slug,
  searchParams,
  serviceName,
  durationFormat,
  dict,
}: {
  locale: Locale;
  slug: string;
  searchParams: Props["searchParams"];
  serviceName: string;
  durationFormat: string;
  dict: Dictionary["booking"];
}) {
  await requireUser(locale, `/services/${slug}/book`);
  const [{ date: requested, start }, service, week] = await Promise.all([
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
  const slots = starts.map((start) => ({
    startsAt: start.toISOString(),
    label: formatClockTime(start, locale),
    period: periodOf(start),
  }));
  const day = formatClinicDate(selected.date, locale);

  return (
    <div className="mt-10">
      <TimePicker
        key={selected.date}
        locale={locale}
        slug={slug}
        heading={fill(dict.timesLabel, { date: day })}
        slots={slots}
        // ?start= is only a preselection (kept across the language switch); the action re-validates it.
        initialStart={typeof start === "string" ? start : null}
        summary={{
          service: serviceName,
          day,
          duration: fill(durationFormat, { minutes: service.durationMinutes }),
          price: formatPrice(service.priceCents, locale),
        }}
        dict={dict}
      >
        <nav aria-labelledby="booking-days">
          <h2 id="booking-days" className="label">
            {dict.daysLabel}
          </h2>
          <ul className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
            {days.map((d) => {
              const { weekday, day: dayOfMonth, month } = formatClinicDateParts(d.date, locale);
              const content = (
                <>
                  <span className="text-eyebrow uppercase">{weekday}</span>
                  <span className="mt-1 font-display text-h3 tabular-nums">{dayOfMonth}</span>
                  {d.open ? (
                    <span className="text-eyebrow">{month}</span>
                  ) : (
                    // "Closed" does not fit a phone-width tile; the dash and dashed border show it.
                    <span className="text-eyebrow">
                      <span aria-hidden="true">–</span>
                      <span className="sr-only">{dict.closed}</span>
                    </span>
                  )}
                </>
              );
              if (!d.open) {
                return (
                  <li key={d.date}>
                    <span aria-disabled="true" className="chip py-2.5">
                      {content}
                    </span>
                  </li>
                );
              }
              return (
                <li key={d.date}>
                  <Link
                    href={`/${locale}/services/${slug}/book?date=${d.date}`}
                    aria-current={d.date === selected.date ? "date" : undefined}
                    scroll={false}
                    className="chip py-2.5"
                  >
                    {content}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </TimePicker>
    </div>
  );
}

// Groups the time list; read on the clinic's clock.
function periodOf(start: Date): Period {
  const hour = Number(toClinicWallClock(start).time.slice(0, 2));
  return hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
}
