import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { refundLatePayment } from "./late-payment";

/** Stands in for the row and Stripe; `calls` records the order of the writes. */
function lateAppointment({ marked, confirmed }: { marked: boolean; confirmed: boolean }) {
  const calls: string[] = [];
  return {
    calls,
    steps: {
      markRefunded: async () => {
        calls.push("mark");
        return marked;
      },
      isConfirmed: async () => confirmed,
      refund: async () => {
        calls.push("refund");
      },
    },
  };
}

describe("refundLatePayment", () => {
  test("keeps the payment when another caller confirmed the visit first", async () => {
    const { calls, steps } = lateAppointment({ marked: false, confirmed: true });
    assert.equal(await refundLatePayment(steps), "confirmed");
    assert.deepEqual(calls, ["mark"]);
  });

  test("throws without refunding when the row is neither marked nor confirmed", async () => {
    const { calls, steps } = lateAppointment({ marked: false, confirmed: false });
    await assert.rejects(refundLatePayment(steps), /could not be marked/);
    assert.deepEqual(calls, ["mark"]);
  });

  test("refunds exactly once, after marking the row", async () => {
    const { calls, steps } = lateAppointment({ marked: true, confirmed: false });
    assert.equal(await refundLatePayment(steps), "refunded");
    assert.deepEqual(calls, ["mark", "refund"]);
  });
});
