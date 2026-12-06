// SERVER ONLY. Stripe client built from STRIPE_SECRET_KEY (read by name from the environment).
import Stripe from "stripe";
import { requireEnv } from "./env.server";

let stripe: Stripe | undefined;

/** Throws a clear server error when STRIPE_SECRET_KEY is missing. */
export function getStripe(): Stripe {
  const key = requireEnv("STRIPE_SECRET_KEY");
  // Fetch-based HTTP client works on the edge/worker runtime as well as Node.
  stripe ??= new Stripe(key, { httpClient: Stripe.createFetchHttpClient() });
  return stripe;
}
