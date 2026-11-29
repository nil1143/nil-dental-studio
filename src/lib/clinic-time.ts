/*
 * The clinic's time zone and the only wall-clock ↔ instant conversion in the app.
 * Pure: Intl + epoch milliseconds only. Never use local-time Date methods (getHours, new Date(y, m, d, h)),
 * so results don't depend on the machine's TZ.
 */

export const CLINIC_TIME_ZONE = "Europe/Warsaw";

/** A clinic calendar date, "YYYY-MM-DD". */
export type ClinicDate = string;
/** Clinic wall-clock time, "HH:MM". */
export type WallTime = string;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

const clinicParts = new Intl.DateTimeFormat("en-US", {
  timeZone: CLINIC_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

function parseDate(date: ClinicDate) {
  const match = DATE_PATTERN.exec(date);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
    return null;
  }
  return { year, month, day };
}

function requireDate(date: ClinicDate) {
  const parsed = parseDate(date);
  if (!parsed) throw new RangeError(`Not a clinic date (YYYY-MM-DD): ${date}`);
  return parsed;
}

/** Strict "YYYY-MM-DD" check with a real calendar day. "2026-02-30" → false. */
export function isClinicDate(value: string): value is ClinicDate {
  return parseDate(value) !== null;
}

/** ISO day of week (1 = Monday … 7 = Sunday). Calendar arithmetic only, no zone needed. */
export function isoDayOfWeek(date: ClinicDate): number {
  const { year, month, day } = requireDate(date);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() || 7;
}

// The clinic's wall clock at `ms`, read back as if it were UTC.
function wallClockAsUtc(ms: number): number {
  const parts: Record<string, number> = {};
  for (const { type, value } of clinicParts.formatToParts(ms)) parts[type] = Number(value);
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

// The zone's UTC offset at an instant: +1 h in CET, +2 h in CEST.
const offsetAt = (ms: number) => wallClockAsUtc(ms) - ms;

/** Instant → clinic date and wall time. */
export function toClinicWallClock(instant: Date): { date: ClinicDate; time: WallTime } {
  const wall = new Date(wallClockAsUtc(instant.getTime()));
  return {
    date: `${pad(wall.getUTCFullYear(), 4)}-${pad(wall.getUTCMonth() + 1)}-${pad(wall.getUTCDate())}`,
    time: `${pad(wall.getUTCHours())}:${pad(wall.getUTCMinutes())}`,
  };
}

/**
 * Wall-clock time on a clinic date → instant.
 * Gap (spring forward, e.g. 02:30 on 29 Mar 2026): throws RangeError, that time doesn't exist.
 * Overlap (fall back, e.g. 02:30 on 25 Oct 2026): returns the earlier instant (still summer time).
 */
export function clinicTimeToInstant(date: ClinicDate, time: WallTime): Date {
  const { year, month, day } = requireDate(date);
  const match = TIME_PATTERN.exec(time);
  if (!match) throw new RangeError(`Not a wall time (HH:MM): ${time}`);
  const local = Date.UTC(year, month - 1, day, Number(match[1]), Number(match[2]));

  // The offsets just before and just after any changeover near this time; keep those that round-trip.
  const matches = [local - offsetAt(local - 3 * HOUR), local - offsetAt(local + 3 * HOUR)].filter(
    (ms) => wallClockAsUtc(ms) === local,
  );
  if (matches.length === 0) throw new RangeError(`${date} ${time} does not exist in ${CLINIC_TIME_ZONE}`);
  return new Date(Math.min(...matches));
}

/** The clinic date `days` calendar days after `date` (negative goes back). Calendar arithmetic only. */
export function addClinicDays(date: ClinicDate, days: number): ClinicDate {
  const { year, month, day } = requireDate(date);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return `${pad(next.getUTCFullYear(), 4)}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}
