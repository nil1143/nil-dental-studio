import "server-only";
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { alias, type AnyPgColumn } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { appointments } from "@/db/schema/booking";
import { blockedTimes, serviceTranslations, services } from "@/db/schema/clinic";
import { defaultLocale, langIfOther, type Locale } from "@/i18n/config";
import { availableStarts, isWithinBookingWindow } from "./availability";
import { addClinicDays, clinicTimeToInstant, type ClinicDate } from "./clinic-time";
import { getWorkingHours } from "./working-hours";

/*
 * Appointment reads and writes. Uncached on purpose: a stale slot list or a stale price would
 * mean a double-booking attempt or a wrong charge. Callers that render sit inside <Suspense>.
 * Every write is one statement guarded by the row's current status, so concurrent callers (the
 * webhook and the return route, or two patients) can't both win.
 */

/** Stripe's minimum for BLIK in PLN. Cheaper services can't go through Checkout, so can't be booked online. */
export const MIN_BOOKABLE_PRICE_CENTS = 200;

/** Fresh read of what a booking needs. Null when the slug is unknown, inactive or under the minimum. */
export async function getBookableService(slug: string) {
  const [row] = await db
    .select({ id: services.id, durationMinutes: services.durationMinutes, priceCents: services.priceCents })
    .from(services)
    .where(and(eq(services.slug, slug), eq(services.active, true)))
    .limit(1);
  return row && row.priceCents >= MIN_BOOKABLE_PRICE_CENTS ? row : null;
}

export type BookableService = NonNullable<Awaited<ReturnType<typeof getBookableService>>>;

// Ranges that hold a slot: confirmed visits and pending ones whose hold has not run out.
const holdsSlot = (now: Date) =>
  or(eq(appointments.status, "confirmed"), and(eq(appointments.status, "pending"), gt(appointments.holdExpiresAt, now)));

/*
 * Half-open [start, end) ranges that intersect. Written as the same tstzrange expression as the gist
 * indexes (the EXCLUDE constraint's on appointments, blocked_times_range_idx) so they can serve it.
 */
const rangeOverlaps = (columns: { startsAt: AnyPgColumn; endsAt: AnyPgColumn }, startsAt: Date, endsAt: Date) =>
  sql`tstzrange(${columns.startsAt}, ${columns.endsAt}, '[)') && tstzrange(${startsAt.toISOString()}::timestamptz, ${endsAt.toISOString()}::timestamptz, '[)')`;

const overlaps = (startsAt: Date, endsAt: Date) => rangeOverlaps(appointments, startsAt, endsAt);

/**
 * Start times that can be booked for the service on a clinic date. The same function feeds the slot
 * list and re-validates the start inside the booking action, so both apply identical rules.
 */
export async function getBookableStarts(service: Pick<BookableService, "durationMinutes">, date: ClinicDate, now: Date) {
  if (!isWithinBookingWindow(date, now)) return [];
  // Midnight is never inside Warsaw's DST gap (02:00–03:00), so both conversions succeed.
  const dayStart = clinicTimeToInstant(date, "00:00");
  const dayEnd = clinicTimeToInstant(addClinicDays(date, 1), "00:00");
  const [week, blocked, held] = await Promise.all([
    getWorkingHours(),
    db
      .select({ startsAt: blockedTimes.startsAt, endsAt: blockedTimes.endsAt })
      .from(blockedTimes)
      .where(rangeOverlaps(blockedTimes, dayStart, dayEnd)),
    db
      .select({ startsAt: appointments.startsAt, endsAt: appointments.endsAt })
      .from(appointments)
      .where(and(overlaps(dayStart, dayEnd), holdsSlot(now))),
  ]);
  return availableStarts({ date, durationMinutes: service.durationMinutes, week, busy: [...blocked, ...held], now });
}

/**
 * Frees a range for a new booking: pending rows overlapping it whose hold ran out become expired.
 * Holds outlast their Checkout Session, so a session that can still be paid is never released here.
 */
export async function releaseStaleHolds(startsAt: Date, endsAt: Date, now: Date) {
  await db
    .update(appointments)
    .set({ status: "expired" })
    .where(and(eq(appointments.status, "pending"), lte(appointments.holdExpiresAt, now), overlaps(startsAt, endsAt)));
}

/** Postgres exclusion_violation: another appointment already holds an overlapping range. */
export function isSlotTaken(error: unknown): boolean {
  for (let e: unknown = error; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: unknown }).code === "23P01") return true;
  }
  return false;
}

/** Inserts the pending hold. Throws on 23P01 (check with isSlotTaken). */
export async function insertPendingAppointment(values: {
  userId: string;
  service: BookableService;
  startsAt: Date;
  locale: Locale;
  holdExpiresAt: Date;
}) {
  const [row] = await db
    .insert(appointments)
    .values({
      userId: values.userId,
      serviceId: values.service.id,
      startsAt: values.startsAt,
      endsAt: new Date(values.startsAt.getTime() + values.service.durationMinutes * 60_000),
      priceCents: values.service.priceCents,
      locale: values.locale,
      holdExpiresAt: values.holdExpiresAt,
    })
    .returning({ id: appointments.id, startsAt: appointments.startsAt, priceCents: appointments.priceCents });
  return row;
}

export async function attachCheckoutSession(appointmentId: string, sessionId: string) {
  await db
    .update(appointments)
    .set({ stripeCheckoutSessionId: sessionId })
    .where(and(eq(appointments.id, appointmentId), eq(appointments.status, "pending")));
}

/** pending → expired for one appointment (its Checkout Session could not be created). */
export async function expirePendingAppointment(appointmentId: string) {
  await db
    .update(appointments)
    .set({ status: "expired" })
    .where(and(eq(appointments.id, appointmentId), eq(appointments.status, "pending")));
}

/** pending → expired for the appointment paid through this session: expired, failed or cancelled. */
export async function releaseCheckoutSession(sessionId: string) {
  await db
    .update(appointments)
    .set({ status: "expired" })
    .where(and(eq(appointments.stripeCheckoutSessionId, sessionId), eq(appointments.status, "pending")));
}

export async function getAppointmentById(appointmentId: string) {
  const [row] = await db
    .select({
      id: appointments.id,
      userId: appointments.userId,
      status: appointments.status,
      locale: appointments.locale,
      startsAt: appointments.startsAt,
      endsAt: appointments.endsAt,
      priceCents: appointments.priceCents,
      stripeCheckoutSessionId: appointments.stripeCheckoutSessionId,
      stripePaymentIntentId: appointments.stripePaymentIntentId,
      serviceSlug: services.slug,
    })
    .from(appointments)
    .innerJoin(services, eq(services.id, appointments.serviceId))
    .where(eq(appointments.id, appointmentId))
    .limit(1);
  return row ?? null;
}

/**
 * The guarded flip that makes fulfilment exactly-once: only the caller whose UPDATE matches a still
 * pending row gets `true`. Everyone else (a duplicate event, the return route losing the race) gets false.
 */
export async function confirmPendingAppointment(appointmentId: string, sessionId: string, paymentIntentId: string) {
  const rows = await db
    .update(appointments)
    .set({ status: "confirmed", stripePaymentIntentId: paymentIntentId })
    .where(
      and(
        eq(appointments.id, appointmentId),
        eq(appointments.status, "pending"),
        eq(appointments.stripeCheckoutSessionId, sessionId),
      ),
    )
    .returning({ id: appointments.id });
  return rows.length === 1;
}

/**
 * A payment landed after its hold was released. Re-take the slot if it is still free; throws 23P01
 * when someone else holds it. `stripePaymentIntentId IS NULL` marks "not refunded yet" on expired rows.
 */
export async function reconfirmExpiredAppointment(appointmentId: string, sessionId: string, paymentIntentId: string) {
  const rows = await db
    .update(appointments)
    .set({ status: "confirmed", stripePaymentIntentId: paymentIntentId })
    .where(
      and(
        eq(appointments.id, appointmentId),
        eq(appointments.status, "expired"),
        eq(appointments.stripeCheckoutSessionId, sessionId),
        isNull(appointments.stripePaymentIntentId),
      ),
    )
    .returning({ id: appointments.id });
  return rows.length === 1;
}

/**
 * Records a late payment that is being refunded, before the refund is made, so the row can never be
 * re-confirmed afterwards; a retry only repeats the (idempotent) refund. True when the row is marked,
 * also by an earlier attempt; false (say, the visit was confirmed meanwhile) means: do not refund.
 */
export async function markExpiredAppointmentRefunded(appointmentId: string, paymentIntentId: string) {
  const rows = await db
    .update(appointments)
    .set({ stripePaymentIntentId: paymentIntentId })
    .where(and(eq(appointments.id, appointmentId), inArray(appointments.status, ["expired", "cancelled"])))
    .returning({ id: appointments.id });
  return rows.length === 1;
}

/** A delayed payment method is still settling: keep holding the slot until the visit ends. */
export async function extendHoldUntilVisitEnds(appointmentId: string, sessionId: string) {
  const [row] = await db
    .select({ endsAt: appointments.endsAt })
    .from(appointments)
    .where(eq(appointments.id, appointmentId))
    .limit(1);
  if (!row) return;
  await db
    .update(appointments)
    .set({ holdExpiresAt: row.endsAt })
    .where(
      and(
        eq(appointments.id, appointmentId),
        eq(appointments.status, "pending"),
        eq(appointments.stripeCheckoutSessionId, sessionId),
      ),
    );
}

const fallbackText = alias(serviceTranslations, "fallback_text");
const localeText = alias(serviceTranslations, "locale_text");

/*
 * A patient's own appointments. Every query filters by `userId` in SQL, so one patient can never read
 * another's rows, whatever id the URL carries. Shown: rows holding their slot, cancelled visits, and
 * rows where money arrived (refunded late payments). Lapsed unpaid holds are noise and stay hidden.
 */
function selectPatientAppointments(userId: string, locale: Locale, now: Date, narrowedBy?: SQL) {
  return db
    .select({
      id: appointments.id,
      status: appointments.status,
      startsAt: appointments.startsAt,
      endsAt: appointments.endsAt,
      priceCents: appointments.priceCents,
      createdAt: appointments.createdAt,
      // Only whether money arrived; the PaymentIntent id itself never leaves the server.
      paymentReceived: isNotNull(appointments.stripePaymentIntentId).mapWith(Boolean),
      serviceSlug: services.slug,
      fallbackName: fallbackText.name,
      localizedName: localeText.name,
    })
    .from(appointments)
    .innerJoin(services, eq(services.id, appointments.serviceId))
    .leftJoin(fallbackText, and(eq(fallbackText.serviceId, services.id), eq(fallbackText.locale, defaultLocale)))
    .leftJoin(localeText, and(eq(localeText.serviceId, services.id), eq(localeText.locale, locale)))
    .where(
      and(
        eq(appointments.userId, userId),
        or(holdsSlot(now), eq(appointments.status, "cancelled"), isNotNull(appointments.stripePaymentIntentId)),
        narrowedBy,
      ),
    )
    .$dynamic();
}

function toPatientAppointment(
  { localizedName, fallbackName, ...row }: Awaited<ReturnType<typeof selectPatientAppointments>>[number],
  locale: Locale,
) {
  return {
    ...row,
    serviceName: localizedName ?? fallbackName ?? "",
    // `lang` for the name when it fell back to the default locale's text.
    serviceNameLang: localizedName === null ? langIfOther(defaultLocale, locale) : undefined,
  };
}

export type PatientAppointment = ReturnType<typeof toPatientAppointment>;

/** All of the patient's visible appointments, newest first (split them with `splitVisits`). */
export async function getPatientAppointments(userId: string, locale: Locale, now: Date) {
  const rows = await selectPatientAppointments(userId, locale, now).orderBy(
    desc(appointments.startsAt),
    asc(appointments.id),
  );
  return rows.map((row) => toPatientAppointment(row, locale));
}

/** One of the patient's own appointments, or null when it does not exist or belongs to someone else. */
export async function getPatientAppointment(userId: string, appointmentId: string, locale: Locale, now: Date) {
  const [row] = await selectPatientAppointments(userId, locale, now, eq(appointments.id, appointmentId)).limit(1);
  return row ? toPatientAppointment(row, locale) : null;
}
