import "server-only";
import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import { db } from "@/db";
import { stripeEvents } from "@/db/schema/booking";
import type { Locale } from "@/i18n/config";
import { getDictionaryFor } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import {
  attachCheckoutSession,
  confirmPendingAppointment,
  expirePendingAppointment,
  extendHoldUntilVisitEnds,
  getAppointmentById,
  getBookableService,
  getBookableStarts,
  insertPendingAppointment,
  isSlotTaken,
  markExpiredAppointmentRefunded,
  reconfirmExpiredAppointment,
  releaseCheckoutSession,
  releaseStaleHolds,
} from "./appointments";
import type { BookingInput } from "./booking-input";
import { toClinicWallClock } from "./clinic-time";
import { env } from "./env";
import { formatVisitTime } from "./format";
import { refundLatePayment } from "./late-payment";
import { getStripe } from "./stripe";

/*
 * Booking and payment with Stripe Checkout. The browser only chooses a service and a start; price,
 * duration and payment status come from our database and from Stripe, never from the request.
 * Nothing personal or clinical goes to Stripe metadata or the logs: only appointment and session ids.
 */

const MINUTE = 60_000;
// Stripe requires expires_at ≥ 30 min after the session is created; the extra minute covers latency.
const CHECKOUT_LIFETIME_MINUTES = 31;
// The hold outlives the session, so releasing a stale hold never frees a slot that can still be paid.
const HOLD_GRACE_MINUTES = 5;
// Tags these sessions in the Dashboard.
const INTEGRATION_IDENTIFIER = "nil-dental-booking-qhtzmwpa";

export type BookingResult = { ok: true; url: string } | { ok: false; error: "unavailable" | "slotTaken" | "paymentUnavailable" };

/** Holds the slot as a pending appointment, then opens a Checkout Session for it. */
export async function startBooking(input: BookingInput, userId: string, email: string): Promise<BookingResult> {
  const service = await getBookableService(input.slug);
  if (!service) return { ok: false, error: "unavailable" };

  const now = new Date();
  const { startsAt, locale } = input;
  const endsAt = new Date(startsAt.getTime() + service.durationMinutes * MINUTE);
  const checkoutExpiresAt = new Date(now.getTime() + CHECKOUT_LIFETIME_MINUTES * MINUTE);

  // 1. Free the range from holds that ran out, so they neither block the re-check nor the insert.
  await releaseStaleHolds(startsAt, endsAt, now);

  // 2. Re-validate: grid, opening hours, lead time, blocked times and visible overlaps.
  const starts = await getBookableStarts(service, toClinicWallClock(startsAt).date, now);
  if (!starts.some((start) => start.getTime() === startsAt.getTime())) return { ok: false, error: "slotTaken" };

  // 3. Hold it. The EXCLUDE constraint settles races the re-check could not see.
  let appointment;
  try {
    appointment = await insertPendingAppointment({
      userId,
      service,
      startsAt,
      locale,
      holdExpiresAt: new Date(checkoutExpiresAt.getTime() + HOLD_GRACE_MINUTES * MINUTE),
    });
  } catch (error) {
    if (isSlotTaken(error)) return { ok: false, error: "slotTaken" };
    throw error;
  }

  // 4. Pay for it. If Stripe fails, release the hold at once rather than blocking the slot.
  try {
    const session = await createCheckoutSession({ ...appointment, locale, email, expiresAt: checkoutExpiresAt });
    if (!session.url) throw new Error("Checkout Session has no URL");
    await attachCheckoutSession(appointment.id, session.id);
    return { ok: true, url: session.url };
  } catch (error) {
    console.error(`checkout: could not open a session for appointment ${appointment.id}`, errorCode(error));
    await expirePendingAppointment(appointment.id);
    return { ok: false, error: "paymentUnavailable" };
  }
}

async function createCheckoutSession(a: {
  id: string;
  startsAt: Date;
  priceCents: number;
  locale: Locale;
  email: string;
  expiresAt: Date;
}) {
  const { booking } = await getDictionaryFor(a.locale);
  return getStripe().checkout.sessions.create(
    {
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "pln",
            unit_amount: a.priceCents,
            // Deliberately generic: a service name is health data and would sit on Stripe receipts.
            product_data: { name: fill(booking.checkoutItem, { when: formatVisitTime(a.startsAt, a.locale) }) },
          },
        },
      ],
      client_reference_id: a.id,
      metadata: { appointmentId: a.id },
      customer_email: a.email,
      locale: a.locale,
      expires_at: Math.floor(a.expiresAt.getTime() / 1000),
      // `locale` only picks the fallback page's language when the routes can't read the row.
      success_url: `${env.APP_URL}/api/checkout/return?session_id={CHECKOUT_SESSION_ID}&locale=${a.locale}`,
      cancel_url: `${env.APP_URL}/api/checkout/cancel?appointment=${a.id}&locale=${a.locale}`,
      integration_identifier: INTEGRATION_IDENTIFIER,
    },
    { idempotencyKey: `checkout-${a.id}` },
  );
}

export type FulfilmentOutcome = "confirmed" | "processing" | "refunded";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Makes our record match Stripe's for one Checkout Session; safe to call any number of times, from
 * the webhook and the return route alike. The session is always re-read from Stripe, so neither the
 * event payload nor the return URL is trusted. Null when the session is not one of our bookings.
 */
export async function fulfillCheckoutSession(
  sessionId: string,
): Promise<{ locale: Locale; outcome: FulfilmentOutcome } | null> {
  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  const appointmentId = session.client_reference_id;
  if (!appointmentId || !UUID_PATTERN.test(appointmentId)) return null;
  const row = await getAppointmentById(appointmentId);
  if (!row) return null;
  const { locale } = row;

  if (
    row.stripeCheckoutSessionId !== session.id ||
    session.mode !== "payment" ||
    session.currency !== "pln" ||
    session.amount_total !== row.priceCents
  ) {
    // Fail loudly (the webhook answers 500, Stripe retries and flags it) rather than drop a payment.
    throw new Error(`checkout: session ${session.id} does not match appointment ${row.id}`);
  }

  if (session.payment_status !== "paid") {
    // Completed with a delayed method: hold the slot until the async result arrives.
    if (session.status === "complete") await extendHoldUntilVisitEnds(row.id, session.id);
    return { locale, outcome: "processing" };
  }

  const paymentIntentId = idOf(session.payment_intent);
  if (!paymentIntentId) throw new Error(`checkout: paid session ${session.id} has no PaymentIntent`);

  if (await confirmPendingAppointment(row.id, session.id, paymentIntentId)) {
    // This caller won the flip: one-time side effects (a confirmation email, later) belong here.
    return { locale, outcome: "confirmed" };
  }

  const current = await getAppointmentById(row.id);
  if (current?.status === "confirmed") return { locale, outcome: "confirmed" };

  // Paid after the hold was released (payment just before expiry, webhook and return both late).
  if (current?.status === "expired" && !current.stripePaymentIntentId) {
    // Holds that ran out still count for the EXCLUDE constraint; they must not cost this patient the slot.
    await releaseStaleHolds(row.startsAt, row.endsAt, new Date());
    try {
      if (await reconfirmExpiredAppointment(row.id, session.id, paymentIntentId)) {
        // This caller won the flip too: the same one-time side effects belong here as above.
        return { locale, outcome: "confirmed" };
      }
    } catch (error) {
      if (!isSlotTaken(error)) throw error;
    }
  }

  // The slot went to someone else: give the money back, unless another caller confirmed the visit
  // meanwhile. The idempotency key makes concurrent callers share one refund; a later retry finds it
  // already refunded.
  const outcome = await refundLatePayment({
    markRefunded: () => markExpiredAppointmentRefunded(row.id, paymentIntentId),
    isConfirmed: async () => (await getAppointmentById(row.id))?.status === "confirmed",
    refund: () => refundPayment(row.id, paymentIntentId),
  });
  return { locale, outcome };
}

async function refundPayment(appointmentId: string, paymentIntentId: string) {
  try {
    await getStripe().refunds.create({ payment_intent: paymentIntentId }, { idempotencyKey: `refund-${appointmentId}` });
  } catch (error) {
    if (errorCode(error) !== "charge_already_refunded") throw error;
  }
}

/**
 * The patient left Checkout through its back link. Expire the session so it can't be paid, then
 * release the hold. A session that is already complete is left alone: fulfilment handles it.
 * Returns where to send the patient, or null when the appointment isn't theirs or isn't pending.
 */
export async function cancelCheckout(appointmentId: string, userId: string) {
  if (!UUID_PATTERN.test(appointmentId)) return null;
  const row = await getAppointmentById(appointmentId);
  if (!row || row.userId !== userId || row.status !== "pending") return null;

  if (row.stripeCheckoutSessionId) {
    const stripe = getStripe();
    try {
      await stripe.checkout.sessions.expire(row.stripeCheckoutSessionId);
    } catch {
      // Not open any more. Release only if Stripe agrees it can no longer be paid.
      const session = await stripe.checkout.sessions.retrieve(row.stripeCheckoutSessionId);
      if (session.status !== "expired") return null;
    }
    await releaseCheckoutSession(row.stripeCheckoutSessionId);
  } else {
    await expirePendingAppointment(row.id);
  }
  return { locale: row.locale, slug: row.serviceSlug, date: toClinicWallClock(row.startsAt).date };
}

export async function isEventProcessed(eventId: string) {
  const [row] = await db.select({ id: stripeEvents.id }).from(stripeEvents).where(eq(stripeEvents.id, eventId)).limit(1);
  return Boolean(row);
}

/** Recorded only after the event was handled, so a failed attempt is retried by Stripe. */
export async function recordEvent(event: Stripe.Event) {
  await db.insert(stripeEvents).values({ id: event.id, type: event.type }).onConflictDoNothing();
}

const idOf = (value: string | { id: string } | null) => (typeof value === "string" ? value : (value?.id ?? null));

function errorCode(error: unknown) {
  return error && typeof error === "object" && "code" in error ? String(error.code) : undefined;
}
