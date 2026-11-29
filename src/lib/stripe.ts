import "server-only";
import Stripe from "stripe";
import { env } from "./env";

// Created on first use, so a build or a page that never pays needs no Stripe key. `env` refuses
// live keys. apiVersion is left unset on purpose: the SDK pins the version it was built for.
let client: Stripe | undefined;

export function getStripe(): Stripe {
  client ??= new Stripe(env.STRIPE_SECRET_KEY);
  return client;
}
