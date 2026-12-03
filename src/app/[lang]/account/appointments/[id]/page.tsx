import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Locale } from "@/i18n/config";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import { getPatientAppointment } from "@/lib/appointments";
import { formatClockTime, formatPrice, formatVisitDate, formatVisitTime } from "@/lib/format";
import { isAppointmentId, isUpcoming, paymentStatus } from "@/lib/patient-visits";
import { sampleContact } from "@/lib/sample-clinic";
import { requireUser } from "@/lib/session";

// Generic title on purpose: the service name is health data and would sit in tabs and history.
export async function generateMetadata(): Promise<Metadata> {
  const { appointment } = await getDictionary();
  return { title: appointment.metaTitle, robots: { index: false } };
}

export default async function AppointmentPage({ params }: PageProps<"/[lang]/account/appointments/[id]">) {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <article aria-labelledby="appointment-title" className="pt-10 pb-(--section-space) md:pt-16">
      <div className="shell-narrow">
        <Link href={`/${locale}/account`} className="link text-small text-ink-muted">
          <span aria-hidden="true">← </span>
          {dict.appointment.back}
        </Link>
        <Suspense fallback={<p className="mt-10 text-ink-muted">{dict.appointment.loading}</p>}>
          <AppointmentDetails locale={locale} dict={dict} params={params} />
        </Suspense>
      </div>
    </article>
  );
}

async function AppointmentDetails({
  locale,
  dict,
  params,
}: {
  locale: Locale;
  dict: Dictionary;
  params: PageProps<"/[lang]/account/appointments/[id]">["params"];
}) {
  const { id } = await params;
  if (!isAppointmentId(id)) notFound();
  const user = await requireUser(locale, `/account/appointments/${id}`);
  // Scoped to the signed-in patient in SQL: someone else's id reads exactly like a missing one.
  const now = new Date();
  const appointment = await getPatientAppointment(user.id, id, locale, now);
  if (!appointment) notFound();

  const t = dict.appointment;
  const payment = paymentStatus(appointment);
  const note = payment === "paid" ? null : t.notes[payment];
  const minutes = Math.round((+appointment.endsAt - +appointment.startsAt) / 60_000);
  const rows = [
    { label: t.dateLabel, value: formatVisitDate(appointment.startsAt, locale) },
    {
      label: t.timeLabel,
      value: fill(t.timeRange, {
        start: formatClockTime(appointment.startsAt, locale),
        end: formatClockTime(appointment.endsAt, locale),
      }),
    },
    { label: t.durationLabel, value: fill(dict.services.duration, { minutes }) },
    { label: t.priceLabel, value: formatPrice(appointment.priceCents, locale) },
    { label: t.paymentLabel, value: dict.account.paymentStatus[payment] },
    { label: t.statusLabel, value: t.visitStatus[appointment.status] },
    { label: t.bookedLabel, value: formatVisitTime(appointment.createdAt, locale) },
    { label: t.referenceLabel, value: appointment.id.slice(0, 8).toUpperCase() },
  ];

  return (
    <>
      <header className="mt-10">
        <p className="eyebrow">{t.eyebrow}</p>
        <h1 id="appointment-title" lang={appointment.serviceNameLang} className="mt-4">
          {appointment.serviceName}
        </h1>
        <Link href={`/${locale}/services/${appointment.serviceSlug}`} className="link mt-4 inline-block text-small">
          {t.serviceLink}
        </Link>
      </header>

      {note && (
        <p role="status" className="card mt-8 p-5 md:p-6">
          {note}
        </p>
      )}

      <section aria-labelledby="appointment-details" className="card mt-8 p-6 md:p-8">
        <h2 id="appointment-details" className="label">
          {t.detailsTitle}
        </h2>
        <dl className="mt-5 divide-y divide-line border-y border-line">
          {rows.map((row) => (
            <div key={row.label} className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr] sm:gap-4">
              <dt className="text-ink-muted">{row.label}</dt>
              <dd className="tabular-nums">{row.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {isUpcoming(appointment, now) && (
        <section aria-labelledby="appointment-help" className="mt-8">
          <h2 id="appointment-help" className="text-h3">
            {t.helpTitle}
          </h2>
          <p className="mt-2 text-ink-muted">{t.helpBody}</p>
          <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
            <a href={sampleContact.phoneHref} className="link whitespace-nowrap">
              {sampleContact.phone}
            </a>
            <a href={`mailto:${sampleContact.email}`} className="link">
              {sampleContact.email}
            </a>
          </p>
        </section>
      )}
    </>
  );
}
