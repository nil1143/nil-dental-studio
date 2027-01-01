/*
 * The last step for a payment that arrived after its slot was lost. Pure control flow with the
 * database and Stripe passed in, so the order that protects the patient's money can be tested.
 */

/**
 * Refunds only after the row was marked. A marked row can never be re-confirmed, so a retry after a
 * failed refund only repeats the (idempotent) refund. When nothing was marked, another caller may have
 * confirmed the visit in the meantime: then the payment stands. Anything else throws, so Stripe retries.
 */
export async function refundLatePayment({
  markRefunded,
  isConfirmed,
  refund,
}: {
  /** True when the row is marked, also when an earlier attempt had already marked it. */
  markRefunded: () => Promise<boolean>;
  /** A fresh read, made only after marking failed. */
  isConfirmed: () => Promise<boolean>;
  refund: () => Promise<void>;
}): Promise<"confirmed" | "refunded"> {
  if (!(await markRefunded())) {
    if (await isConfirmed()) return "confirmed";
    throw new Error("checkout: a late payment could not be marked as refunded");
  }
  await refund();
  return "refunded";
}
