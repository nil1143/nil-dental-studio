/*
 * How a patient's appointments are presented. Pure: no DB, `next/*` or `server-only`.
 * The query in appointments.ts decides which rows a patient sees; this decides how they read.
 */

export type AppointmentStatus = "pending" | "confirmed" | "expired" | "cancelled";

/**
 * paid: confirmed. processing: a pending hold (Checkout open or a delayed method settling).
 * refunded: money arrived but the visit did not happen (late payment for a taken slot, or cancelled).
 * unpaid: cancelled before any payment.
 */
export type PaymentStatus = "paid" | "processing" | "refunded" | "unpaid";

type VisitState = {
  status: AppointmentStatus;
  /** A Stripe PaymentIntent is recorded: set only once money arrived (see the appointments schema). */
  paymentReceived: boolean;
};

export function paymentStatus({ status, paymentReceived }: VisitState): PaymentStatus {
  if (status === "confirmed") return "paid";
  if (status === "pending") return "processing";
  return paymentReceived ? "refunded" : "unpaid";
}

/** Still ahead of the patient: an active booking whose visit has not ended. */
export function isUpcoming(visit: VisitState & { endsAt: Date }, now: Date): boolean {
  return (visit.status === "confirmed" || visit.status === "pending") && visit.endsAt > now;
}

/** Upcoming soonest first; past (including visits that did not go ahead) most recent first. */
export function splitVisits<T extends VisitState & { startsAt: Date; endsAt: Date }>(visits: T[], now: Date) {
  const upcoming = visits.filter((v) => isUpcoming(v, now)).sort((a, b) => +a.startsAt - +b.startsAt);
  const past = visits.filter((v) => !isUpcoming(v, now)).sort((a, b) => +b.startsAt - +a.startsAt);
  return { upcoming, past };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Appointment ids come from the URL; anything that is not a uuid would be a Postgres cast error. */
export const isAppointmentId = (value: string) => UUID.test(value);
