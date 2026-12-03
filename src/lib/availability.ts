import {
  addClinicDays,
  clinicTimeToInstant,
  isClinicDate,
  isoDayOfWeek,
  toClinicWallClock,
  type ClinicDate,
} from "./clinic-time";

/*
 * Bookable start times for a service on a clinic date. Pure and advisory: the appointments EXCLUDE
 * constraint is what prevents double booking. Callers load the inputs uncached (a stale slot list
 * means a double booking attempt) and pass `now`, so this module never reads the clock or the DB.
 */

/** Grid spacing; the grid starts at opening time. */
export const SLOT_STEP_MINUTES = 15;
/** The earliest start offered is now + this lead time. */
export const MIN_LEAD_MINUTES = 120;
/** Bookable clinic dates: today and the following days, this many in all. */
export const BOOKING_WINDOW_DAYS = 14;

/** Whether a clinic date falls inside the booking window that starts on `now`'s clinic date. */
export function isWithinBookingWindow(date: ClinicDate, now: Date): boolean {
  const today = toClinicWallClock(now).date;
  // ISO dates compare correctly as strings.
  return date >= today && date <= addClinicDays(today, BOOKING_WINDOW_DAYS - 1);
}

const MINUTE = 60_000;

/** Half-open instant range [startsAt, endsAt): blocked times and occupied appointments. */
export type BusyRange = { startsAt: Date; endsAt: Date };
/** One day of `getWorkingHours()`: clinic wall-clock "HH:MM", both null when closed. */
export type DayHours = { dayOfWeek: number; opens: string | null; closes: string | null };

/** Start instants, ascending, where the whole service fits inside opening hours and clear of `busy`. */
export function availableStarts({
  date,
  durationMinutes,
  week,
  busy,
  now,
}: {
  date: ClinicDate;
  durationMinutes: number;
  week: readonly DayHours[];
  busy: readonly BusyRange[];
  now: Date;
}): Date[] {
  if (!isClinicDate(date)) throw new RangeError(`Not a clinic date (YYYY-MM-DD): ${date}`);
  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) {
    throw new RangeError(`Duration must be a positive integer of minutes: ${durationMinutes}`);
  }
  const dayOfWeek = isoDayOfWeek(date);
  const hours = week.find((day) => day.dayOfWeek === dayOfWeek);
  if (!hours) throw new RangeError(`No working hours row for ISO day ${dayOfWeek}`);
  if (hours.opens === null || hours.closes === null) return [];

  const openAt = clinicTimeToInstant(date, hours.opens).getTime();
  const closeAt = clinicTimeToInstant(date, hours.closes).getTime();
  const earliest = now.getTime() + MIN_LEAD_MINUTES * MINUTE;
  const duration = durationMinutes * MINUTE;
  const ranges = busy.map((b) => [b.startsAt.getTime(), b.endsAt.getTime()] as const);

  const starts: Date[] = [];
  for (let start = openAt; start + duration <= closeAt; start += SLOT_STEP_MINUTES * MINUTE) {
    const end = start + duration;
    if (start < earliest) continue;
    if (ranges.some(([busyStart, busyEnd]) => start < busyEnd && busyStart < end)) continue;
    starts.push(new Date(start));
  }
  return starts;
}
