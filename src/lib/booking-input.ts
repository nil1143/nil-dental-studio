import { hasLocale, type Locale } from "../i18n/config";

/*
 * The only fields a booking form may send: locale, service slug and start instant. Everything else
 * (price, duration, end time, status) comes from the database. Pure, so it is unit-tested.
 */

export type BookingInput = { locale: Locale; slug: string; startsAt: Date };

// Same rule as the services_slug_format check.
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// What Date#toISOString() produces: UTC, millisecond precision.
const INSTANT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

type FieldSource = { get(name: string): unknown };

const text = (form: FieldSource, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : null;
};

export function parseBookingInput(form: FieldSource): BookingInput | null {
  const locale = text(form, "locale");
  const slug = text(form, "slug");
  const start = text(form, "startsAt");
  if (!locale || !hasLocale(locale)) return null;
  if (!slug || slug.length > 100 || !SLUG_PATTERN.test(slug)) return null;
  if (!start || !INSTANT_PATTERN.test(start)) return null;
  const startsAt = new Date(start);
  if (Number.isNaN(startsAt.getTime()) || startsAt.toISOString() !== start) return null;
  return { locale, slug, startsAt };
}
