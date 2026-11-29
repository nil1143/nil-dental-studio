"use server";

import { redirect } from "next/navigation";
import { parseBookingInput } from "@/lib/booking-input";
import { startBooking, type BookingResult } from "@/lib/checkout";
import { requireUser } from "@/lib/session";

export type BookingState = { error: "invalid" | Extract<BookingResult, { ok: false }>["error"] } | null;

/*
 * Books the chosen start and sends the patient to Stripe Checkout. Trusts only locale, slug and start
 * from the form, all validated. lang() does not work in actions, so the form carries the locale.
 * Auth is checked here as well as on the page, because anyone can post to an action.
 */
export async function bookAppointment(_previous: BookingState, formData: FormData): Promise<BookingState> {
  const input = parseBookingInput(formData);
  if (!input) return { error: "invalid" };
  const user = await requireUser(input.locale, `/services/${input.slug}/book`);
  const result = await startBooking(input, user.id, user.email);
  if (!result.ok) return { error: result.error };
  redirect(result.url);
}
