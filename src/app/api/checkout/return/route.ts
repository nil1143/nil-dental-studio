import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, hasLocale } from "@/i18n/config";
import { fulfillCheckoutSession } from "@/lib/checkout";
import { env } from "@/lib/env";
import { describeError } from "@/lib/log-error";

/*
 * Stripe Checkout's success_url. The session id is only a lookup key: fulfilment re-reads the session
 * from Stripe, so a forged id can at most make our record match Stripe's. No auth needed, and nothing
 * is rendered here; /account shows the visit to its owner. The webhook confirms the visit too, so a
 * patient who never comes back is still booked.
 */
const SESSION_ID = /^cs_test_\w+$/;

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const sessionId = searchParams.get("session_id") ?? "";
  const requested = searchParams.get("locale") ?? "";
  // The row's locale wins below; this one only localizes the fallback.
  const fallbackLocale = hasLocale(requested) ? requested : defaultLocale;
  let target = `/${fallbackLocale}/account?booking=processing`;
  if (SESSION_ID.test(sessionId)) {
    try {
      const result = await fulfillCheckoutSession(sessionId);
      if (result) target = `/${result.locale}/account?booking=${result.outcome}`;
    } catch (error) {
      // Stripe or the database failed: the webhook will finish the job; say it is processing.
      console.error(`checkout return: fulfilment failed for session ${sessionId}: ${describeError(error)}`);
    }
  }
  return NextResponse.redirect(new URL(target, env.APP_URL), 303);
}
