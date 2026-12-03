import type Stripe from "stripe";
import { releaseCheckoutSession } from "@/lib/appointments";
import { fulfillCheckoutSession, isEventProcessed, recordEvent } from "@/lib/checkout";
import { env } from "@/lib/env";
import { describeError } from "@/lib/log-error";
import { getStripe } from "@/lib/stripe";

/*
 * Stripe webhook. Authenticated only by its signature (outside proxy.ts, no session). Every handler
 * is idempotent, so a duplicate delivery is harmless; stripe_events only skips the repeat work and is
 * written after success, so a failure returns 500 and Stripe retries. Logs carry event ids and error codes only.
 */
export async function POST(request: Request) {
  const body = await request.text();
  // Outside the try: a missing key is a server error, not an invalid signature.
  const stripe = getStripe();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      request.headers.get("stripe-signature") ?? "",
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  try {
    if (await isEventProcessed(event.id)) return new Response(null, { status: 200 });
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        await fulfillCheckoutSession(event.data.object.id);
        break;
      case "checkout.session.async_payment_failed":
      case "checkout.session.expired":
        await releaseCheckoutSession(event.data.object.id);
        break;
    }
    await recordEvent(event);
    return new Response(null, { status: 200 });
  } catch (error) {
    console.error(`stripe webhook: handling ${event.type} ${event.id} failed: ${describeError(error)}`);
    return new Response("Handler failed", { status: 500 });
  }
}
