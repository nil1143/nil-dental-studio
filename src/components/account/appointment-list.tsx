import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { PatientAppointment } from "@/lib/appointments";
import { formatPrice, formatVisitTime } from "@/lib/format";
import { paymentStatus } from "@/lib/patient-visits";

// One group of the patient's visits (upcoming or past). Each card links to its detail page.
export function AppointmentList({
  id,
  title,
  empty,
  appointments,
  locale,
  dict,
}: {
  id: string;
  title: string;
  empty: string;
  appointments: PatientAppointment[];
  locale: Locale;
  dict: Dictionary["account"];
}) {
  return (
    <section aria-labelledby={id}>
      <h3 id={id} className="label">
        {title}
      </h3>
      {appointments.length === 0 ? (
        <p className="mt-3 text-ink-muted">{empty}</p>
      ) : (
        <ul className="mt-4 grid gap-4">
          {appointments.map((a) => {
            const payment = paymentStatus(a);
            return (
              <li
                key={a.id}
                className="card relative grid gap-2 p-5 transition-colors duration-200 has-[a:hover]:border-line-strong has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-3 has-[a:focus-visible]:outline-primary sm:grid-cols-[1fr_auto] sm:items-baseline md:p-6"
              >
                <div>
                  <p lang={a.serviceNameLang} className="item-title">
                    {/* Stretched link: the whole card opens the detail view; the service names it. */}
                    <Link
                      href={`/${locale}/account/appointments/${a.id}`}
                      className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none"
                    >
                      {a.serviceName}
                    </Link>
                  </p>
                  <p className="mt-1 text-ink-muted">{formatVisitTime(a.startsAt, locale)}</p>
                </div>
                <div className="text-small sm:text-right">
                  <p className={payment === "paid" ? "font-medium" : "text-ink-muted"}>{dict.paymentStatus[payment]}</p>
                  <p className="mt-1 text-ink-muted">{formatPrice(a.priceCents, locale)}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
