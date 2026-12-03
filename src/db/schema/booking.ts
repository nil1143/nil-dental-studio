import { relations, sql } from "drizzle-orm";
import { check, index, integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
// Relative on purpose: drizzle-kit loads this file without the `@/` path alias.
import { user } from "./auth";
import { localeEnum, services } from "./clinic";

/*
 * pending → confirmed (paid) | expired (hold released, never paid). `cancelled` is reserved for
 * cancelling a confirmed visit. expired → confirmed happens only when a payment lands after the
 * hold was released and the slot is still free (src/lib/checkout.ts).
 */
export const appointmentStatus = pgEnum("appointment_status", ["pending", "confirmed", "expired", "cancelled"]);

/*
 * One visit in a time slot. pending and confirmed rows hold their [startsAt, endsAt) range: the
 * hand-written EXCLUDE constraint in migration 0004 rejects overlaps (error 23P01). drizzle-kit
 * does not know that constraint; reject any generated migration that drops it.
 */
export const appointments = pgTable(
  "appointments",
  {
    id: uuid().primaryKey().defaultRandom(),
    // Restrict, not cascade: payment records outlive accounts.
    userId: uuid()
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    serviceId: uuid()
      .notNull()
      .references(() => services.id, { onDelete: "restrict" }),
    startsAt: timestamp({ withTimezone: true }).notNull(),
    // Snapshots taken at booking: start + the service's duration, and its price in grosze.
    endsAt: timestamp({ withTimezone: true }).notNull(),
    priceCents: integer().notNull(),
    // The locale the patient booked in; the return and cancel handlers redirect into it.
    locale: localeEnum().notNull(),
    status: appointmentStatus().notNull().default("pending"),
    // A pending row stops holding its slot after this instant (Checkout expiry + grace).
    holdExpiresAt: timestamp({ withTimezone: true }),
    // Null only between the insert and the Checkout Session being created.
    stripeCheckoutSessionId: text().unique(),
    stripePaymentIntentId: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("appointments_valid_range", sql`${t.endsAt} > ${t.startsAt}`),
    check("appointments_price_positive", sql`${t.priceCents} > 0`),
    check("appointments_pending_has_hold", sql`${t.status} <> 'pending' OR ${t.holdExpiresAt} IS NOT NULL`),
    // Set only once money arrived, so never on a hold that is still unpaid.
    check("appointments_pending_unpaid", sql`${t.status} <> 'pending' OR ${t.stripePaymentIntentId} IS NULL`),
    index("appointments_user_starts_idx").on(t.userId, t.startsAt),
  ],
);

export const appointmentsRelations = relations(appointments, ({ one }) => ({
  user: one(user, { fields: [appointments.userId], references: [user.id] }),
  service: one(services, { fields: [appointments.serviceId], references: [services.id] }),
}));

// Stripe webhook events already handled. A fast path and audit trail: handlers are idempotent anyway.
export const stripeEvents = pgTable("stripe_events", {
  id: text().primaryKey(),
  type: text().notNull(),
  processedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
