import type { Locale } from "@/i18n/config";
import { CLINIC_TIME_ZONE, type ClinicDate } from "./clinic-time";

const intlLocale: Record<Locale, string> = { en: "en-GB", pl: "pl-PL" };

// The only money formatter. Amounts are integer grosze; currency is PLN in every locale.
export function formatPrice(grosze: number, locale: Locale): string {
  return new Intl.NumberFormat(intlLocale[locale], {
    style: "currency",
    currency: "PLN",
    trailingZeroDisplay: "stripIfInteger",
  }).format(grosze / 100);
}

// Instants are shown in the active locale's style but always on the clinic's clock.
export function formatVisitTime(instant: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    timeZone: CLINIC_TIME_ZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(instant);
}

export function formatClockTime(instant: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale[locale], { timeZone: CLINIC_TIME_ZONE, timeStyle: "short" }).format(
    instant,
  );
}

// A clinic calendar date ("YYYY-MM-DD"), e.g. "Tue 1 Dec". Read at UTC noon: the date has no zone.
export function formatClinicDate(date: ClinicDate, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(`${date}T12:00:00Z`));
}
