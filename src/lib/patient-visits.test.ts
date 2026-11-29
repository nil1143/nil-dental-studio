import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { isAppointmentId, isUpcoming, paymentStatus, splitVisits, type AppointmentStatus } from "./patient-visits";

const now = new Date("2026-12-01T10:00:00Z");
const visit = (id: string, status: AppointmentStatus, startsAt: string, minutes = 30, paymentReceived = status === "confirmed") => {
  const start = new Date(startsAt);
  return { id, status, paymentReceived, startsAt: start, endsAt: new Date(+start + minutes * 60_000) };
};

describe("paymentStatus", () => {
  test("maps each status", () => {
    assert.equal(paymentStatus({ status: "confirmed", paymentReceived: true }), "paid");
    assert.equal(paymentStatus({ status: "pending", paymentReceived: false }), "processing");
    assert.equal(paymentStatus({ status: "expired", paymentReceived: true }), "refunded");
    assert.equal(paymentStatus({ status: "cancelled", paymentReceived: true }), "refunded");
    assert.equal(paymentStatus({ status: "cancelled", paymentReceived: false }), "unpaid");
  });
});

describe("isUpcoming", () => {
  test("a visit in progress is still upcoming; one that has ended is past", () => {
    assert.equal(isUpcoming(visit("a", "confirmed", "2026-12-01T09:45:00Z"), now), true);
    assert.equal(isUpcoming(visit("a", "confirmed", "2026-12-01T09:30:00Z"), now), false);
  });

  test("a refunded or cancelled future visit is not upcoming", () => {
    assert.equal(isUpcoming(visit("a", "expired", "2026-12-05T09:00:00Z", 30, true), now), false);
    assert.equal(isUpcoming(visit("a", "cancelled", "2026-12-05T09:00:00Z"), now), false);
  });
});

describe("splitVisits", () => {
  test("upcoming soonest first, past most recent first", () => {
    const { upcoming, past } = splitVisits(
      [
        visit("later", "confirmed", "2026-12-10T09:00:00Z"),
        visit("old", "confirmed", "2026-11-01T09:00:00Z"),
        visit("soon", "pending", "2026-12-02T09:00:00Z"),
        visit("refunded", "expired", "2026-12-03T09:00:00Z", 30, true),
        visit("recent", "confirmed", "2026-11-20T09:00:00Z"),
      ],
      now,
    );
    assert.deepEqual(upcoming.map((v) => v.id), ["soon", "later"]);
    assert.deepEqual(past.map((v) => v.id), ["refunded", "recent", "old"]);
  });
});

describe("isAppointmentId", () => {
  test("accepts a uuid, rejects anything else", () => {
    assert.equal(isAppointmentId("3f2b8c1e-9d4a-4b7e-8f21-0c6d5e4a3b21"), true);
    assert.equal(isAppointmentId("not-a-uuid"), false);
    assert.equal(isAppointmentId("3f2b8c1e-9d4a-4b7e-8f21-0c6d5e4a3b21' or 1=1"), false);
  });
});
