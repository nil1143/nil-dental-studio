import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { addClinicDays, clinicTimeToInstant, isClinicDate, isoDayOfWeek, toClinicWallClock } from "./clinic-time";

const iso = (date: string, time: string) => clinicTimeToInstant(date, time).toISOString();

describe("clinicTimeToInstant", () => {
  test("normal winter and summer days", () => {
    assert.equal(iso("2026-12-01", "09:00"), "2026-12-01T08:00:00.000Z");
    assert.equal(iso("2026-07-01", "09:00"), "2026-07-01T07:00:00.000Z");
  });

  test("spring forward, 2026-03-29: 02:00–02:59 don't exist", () => {
    assert.equal(iso("2026-03-29", "01:59"), "2026-03-29T00:59:00.000Z");
    assert.equal(iso("2026-03-29", "03:00"), "2026-03-29T01:00:00.000Z");
    assert.equal(iso("2026-03-29", "09:00"), "2026-03-29T07:00:00.000Z");
    assert.throws(() => clinicTimeToInstant("2026-03-29", "02:30"), RangeError);
  });

  test("fall back, 2026-10-25: 02:00–02:59 happen twice, the earlier one wins", () => {
    assert.equal(iso("2026-10-25", "01:59"), "2026-10-24T23:59:00.000Z");
    assert.equal(iso("2026-10-25", "02:30"), "2026-10-25T00:30:00.000Z");
    assert.equal(iso("2026-10-25", "03:00"), "2026-10-25T02:00:00.000Z");
    assert.equal(iso("2026-10-25", "09:00"), "2026-10-25T08:00:00.000Z");
  });

  test("rejects malformed input", () => {
    assert.throws(() => clinicTimeToInstant("2026-02-30", "09:00"), RangeError);
    assert.throws(() => clinicTimeToInstant("2026-12-01", "24:00"), RangeError);
    assert.throws(() => clinicTimeToInstant("2026-12-01", "9:00"), RangeError);
  });
});

describe("toClinicWallClock", () => {
  test("round-trips every time that exists", () => {
    const cases = [
      ["2026-12-01", "09:00"],
      ["2026-07-01", "09:00"],
      ["2026-03-29", "01:59"],
      ["2026-03-29", "03:00"],
      ["2026-10-25", "01:59"],
      ["2026-10-25", "02:30"],
      ["2026-10-25", "03:00"],
    ] as const;
    for (const [date, time] of cases) {
      assert.deepEqual(toClinicWallClock(clinicTimeToInstant(date, time)), { date, time });
    }
  });

  test("the second 02:30 on the fall-back day", () => {
    assert.deepEqual(toClinicWallClock(new Date("2026-10-25T01:30:00Z")), { date: "2026-10-25", time: "02:30" });
  });

  test("an instant late on a UTC day is already the next clinic date", () => {
    assert.deepEqual(toClinicWallClock(new Date("2026-03-31T22:30:00Z")), { date: "2026-04-01", time: "00:30" });
  });
});

test("isoDayOfWeek", () => {
  assert.equal(isoDayOfWeek("2026-11-30"), 1);
  assert.equal(isoDayOfWeek("2026-03-29"), 7);
  assert.equal(isoDayOfWeek("2028-02-29"), 2);
});

test("isClinicDate", () => {
  for (const bad of ["2026-02-30", "2026-2-3", "2026-13-01", "", "2026-12-01T00:00"]) {
    assert.equal(isClinicDate(bad), false, bad);
  }
  assert.equal(isClinicDate("2028-02-29"), true);
});

describe("addClinicDays", () => {
  test("crosses month and year ends and leap days", () => {
    assert.equal(addClinicDays("2026-11-30", 1), "2026-12-01");
    assert.equal(addClinicDays("2026-12-31", 1), "2027-01-01");
    assert.equal(addClinicDays("2028-02-28", 1), "2028-02-29");
    assert.equal(addClinicDays("2026-03-01", -1), "2026-02-28");
  });

  test("is calendar arithmetic, unaffected by DST changeovers", () => {
    assert.equal(addClinicDays("2026-03-28", 2), "2026-03-30");
    assert.equal(addClinicDays("2026-10-24", 2), "2026-10-26");
  });
});
