import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  availableStarts,
  BOOKING_WINDOW_DAYS,
  isWithinBookingWindow,
  SLOT_STEP_MINUTES,
  type BusyRange,
  type DayHours,
} from "./availability";
import { clinicTimeToInstant, toClinicWallClock } from "./clinic-time";

// Seed hours (src/db/seed.ts): Sunday closed.
const seedWeek: DayHours[] = [
  { dayOfWeek: 1, opens: "08:00", closes: "18:00" },
  { dayOfWeek: 2, opens: "08:00", closes: "18:00" },
  { dayOfWeek: 3, opens: "10:00", closes: "20:00" },
  { dayOfWeek: 4, opens: "08:00", closes: "18:00" },
  { dayOfWeek: 5, opens: "08:00", closes: "16:00" },
  { dayOfWeek: 6, opens: "09:00", closes: "13:00" },
  { dayOfWeek: 7, opens: null, closes: null },
];
// Both 2026 DST changeovers are Sundays, so these tests open Sunday 09:00–13:00.
const sundayOpenWeek = seedWeek.map((d) => (d.dayOfWeek === 7 ? { ...d, opens: "09:00", closes: "13:00" } : d));

const TUESDAY = "2026-12-01";
const longAgo = new Date("2000-01-01T00:00:00Z");
const at = (time: string, date = TUESDAY) => clinicTimeToInstant(date, time);
const block = (from: string, to: string, date = TUESDAY): BusyRange => ({ startsAt: at(from, date), endsAt: at(to, date) });

function starts(overrides: Partial<Parameters<typeof availableStarts>[0]> = {}) {
  return availableStarts({ date: TUESDAY, durationMinutes: 30, week: seedWeek, busy: [], now: longAgo, ...overrides });
}
const wallTimes = (result: Date[]) => result.map((d) => toClinicWallClock(d).time);

describe("availableStarts", () => {
  test("normal day: every grid point from opening until the service no longer fits", () => {
    const result = starts();
    assert.equal(result.length, 39);
    assert.equal(result[0].toISOString(), "2026-12-01T07:00:00.000Z");
    assert.equal(result.at(-1)!.toISOString(), "2026-12-01T16:30:00.000Z");
    for (let i = 1; i < result.length; i++) {
      assert.equal(result[i].getTime() - result[i - 1].getTime(), SLOT_STEP_MINUTES * 60_000);
    }
  });

  test("closed day returns nothing", () => {
    assert.deepEqual(starts({ date: "2026-11-29" }), []);
  });

  test("block in the middle removes only overlapping starts (half-open edges)", () => {
    const times = wallTimes(starts({ busy: [block("12:00", "13:00")] }));
    assert.ok(times.includes("11:30"), "ends exactly when the block starts");
    assert.ok(times.includes("13:00"), "starts exactly when the block ends");
    for (const gone of ["11:45", "12:00", "12:15", "12:30", "12:45"]) assert.ok(!times.includes(gone), gone);
    assert.equal(times.length, 39 - 5);
  });

  test("blocks crossing opening or closing trim that side only", () => {
    const morning = wallTimes(starts({ busy: [block("07:00", "09:00")] }));
    assert.equal(morning[0], "09:00");
    assert.equal(morning.at(-1), "17:30");
    const evening = wallTimes(starts({ busy: [block("17:00", "19:00")] }));
    assert.equal(evening[0], "08:00");
    assert.equal(evening.at(-1), "16:30");
  });

  test("overlapping, unsorted busy ranges behave like their union", () => {
    const messy = [block("14:00", "15:00"), block("12:00", "13:30"), block("13:00", "14:15")];
    assert.deepEqual(starts({ busy: messy }), starts({ busy: [block("12:00", "15:00")] }));
  });

  test("durations off the grid, and longer than the window", () => {
    assert.equal(wallTimes(starts({ durationMinutes: 45 })).at(-1), "17:15");
    assert.deepEqual(starts({ durationMinutes: 11 * 60 }), []);
  });

  test("minimum lead time", () => {
    assert.equal(wallTimes(starts({ now: at("10:07") }))[0], "12:15");
    assert.deepEqual(starts({ now: at("19:00") }), []);
    assert.deepEqual(starts({ now: new Date("2027-01-01T00:00:00Z") }), []);
  });

  test("spring-forward day uses summer time", () => {
    const result = starts({ date: "2026-03-29", week: sundayOpenWeek });
    assert.equal(result[0].toISOString(), "2026-03-29T07:00:00.000Z");
    assert.equal(result.at(-1)!.toISOString(), "2026-03-29T10:30:00.000Z");
    assert.equal(result.length, 15);
  });

  test("fall-back day uses winter time", () => {
    const result = starts({ date: "2026-10-25", week: sundayOpenWeek });
    assert.equal(result[0].toISOString(), "2026-10-25T08:00:00.000Z");
    assert.equal(result.at(-1)!.toISOString(), "2026-10-25T11:30:00.000Z");
    assert.equal(result.length, 15);
  });

  test("rejects programmer errors", () => {
    assert.throws(() => starts({ date: "2026-02-30" }), RangeError);
    assert.throws(() => starts({ durationMinutes: 0 }), RangeError);
    assert.throws(() => starts({ durationMinutes: 1.5 }), RangeError);
    assert.throws(() => starts({ week: seedWeek.filter((d) => d.dayOfWeek !== 2) }), RangeError);
  });
});

describe("isWithinBookingWindow", () => {
  // 23:30 UTC on 30 Nov is already 1 Dec in Warsaw, so the window starts on the clinic date.
  const now = new Date("2026-11-30T23:30:00Z");

  test("today through the last day of the window", () => {
    assert.equal(BOOKING_WINDOW_DAYS, 14);
    assert.equal(isWithinBookingWindow("2026-12-01", now), true);
    assert.equal(isWithinBookingWindow("2026-12-14", now), true);
  });

  test("past dates and dates beyond the window", () => {
    assert.equal(isWithinBookingWindow("2026-11-30", now), false);
    assert.equal(isWithinBookingWindow("2026-12-15", now), false);
    assert.equal(isWithinBookingWindow("2027-12-01", now), false);
  });
});
