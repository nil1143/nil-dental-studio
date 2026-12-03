import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, hasLocale } from "@/i18n/config";
import { cancelCheckout } from "@/lib/checkout";
import { env } from "@/lib/env";
import { describeError } from "@/lib/log-error";
import { getSessionUser } from "@/lib/session";

/*
 * Stripe Checkout's cancel_url (its back link). Releases the patient's own hold at once, so they can
 * pick the same time again instead of waiting for the hold to run out. Only the owner can cancel.
 * GET although it changes state: Stripe sends the browser here with a plain redirect. The only effect
 * is releasing the caller's own unpaid hold early, which also happens on its own when the hold lapses.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const appointmentId = searchParams.get("appointment") ?? "";
  const requested = searchParams.get("locale") ?? "";
  // The row's locale wins below; this one only localizes the fallback.
  let target = `/${hasLocale(requested) ? requested : defaultLocale}`;
  try {
    const user = await getSessionUser();
    const result = user ? await cancelCheckout(appointmentId, user.id) : null;
    if (result) target = `/${result.locale}/services/${result.slug}/book?date=${result.date}`;
  } catch (error) {
    // The hold still runs out on its own and Checkout's expired event releases it.
    console.error(`checkout cancel: could not release appointment ${appointmentId}: ${describeError(error)}`);
  }
  return NextResponse.redirect(new URL(target, env.APP_URL), 303);
}
