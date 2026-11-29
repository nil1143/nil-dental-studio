import type { Metadata } from "next";
import { Suspense } from "react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { SectionHeading } from "@/components/section-heading";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { getPatientAppointments } from "@/lib/appointments";
import { formatPrice, formatVisitTime } from "@/lib/format";
import { requireUser } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const { account } = await getDictionary();
  return { title: account.metaTitle, robots: { index: false } };
}

// ?booking=… is set by the Checkout return route. It only picks a message; the list below is the truth.
const bookingNotice = {
  confirmed: "bookingConfirmed",
  processing: "bookingProcessing",
  refunded: "bookingRefunded",
} as const;

export default async function AccountPage({ searchParams }: PageProps<"/[lang]/account">) {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <section aria-labelledby="account-title" className="pt-10 pb-(--section-space) md:pt-16">
      <div className="shell-narrow">
        <SectionHeading as="h1" id="account-title" eyebrow={dict.account.eyebrow} title={dict.account.title} />
        <Suspense fallback={<p className="mt-10 text-ink-muted">{dict.account.loading}</p>}>
          <AccountDetails locale={locale} dict={dict.account} searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}

async function AccountDetails({
  locale,
  dict,
  searchParams,
}: {
  locale: Locale;
  dict: Dictionary["account"];
  searchParams: PageProps<"/[lang]/account">["searchParams"];
}) {
  const user = await requireUser(locale, "/account");
  const [{ booking }, appointments] = await Promise.all([
    searchParams,
    getPatientAppointments(user.id, locale, new Date()),
  ]);
  const notice = typeof booking === "string" && booking in bookingNotice
    ? dict[bookingNotice[booking as keyof typeof bookingNotice]]
    : null;

  return (
    <div className="mt-10 grid gap-10">
      {notice && (
        <p role="status" className="card p-5 md:p-6">
          {notice}
        </p>
      )}

      <section aria-labelledby="account-appointments">
        <h2 id="account-appointments" className="text-h3">
          {dict.appointmentsTitle}
        </h2>
        {appointments.length === 0 ? (
          <p className="mt-4 text-ink-muted">{dict.noAppointments}</p>
        ) : (
          <ul className="mt-6 grid gap-4">
            {appointments.map((a) => (
              <li key={a.id} className="card grid gap-2 p-5 sm:grid-cols-[1fr_auto] sm:items-baseline md:p-6">
                <div>
                  <p className="item-title">{a.serviceName}</p>
                  <p className="mt-1 text-ink-muted">{formatVisitTime(a.startsAt, locale)}</p>
                </div>
                <div className="text-small sm:text-right">
                  <p className="font-medium">{a.status === "confirmed" ? dict.statusConfirmed : dict.statusPending}</p>
                  <p className="mt-1 text-ink-muted">{formatPrice(a.priceCents, locale)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="card grid gap-8 p-6 md:p-8">
        <dl className="grid gap-6 sm:grid-cols-2">
          <div>
            <dt className="label">{dict.nameLabel}</dt>
            <dd className="mt-2">{user.name}</dd>
          </div>
          <div>
            <dt className="label">{dict.emailLabel}</dt>
            <dd className="mt-2 break-words">{user.email}</dd>
          </div>
        </dl>
        <div>
          <SignOutButton locale={locale} label={dict.signOut} pendingLabel={dict.signingOut} />
        </div>
      </div>
    </div>
  );
}
