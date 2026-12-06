// SERVER ONLY: Stripe webhook handling, written against a small BookingStore so it can be tested
// without a database.
import Stripe from "stripe";
import type { BookingStatus } from "@/integrations/supabase/database";
import { UUID_RE } from "@/lib/booking-input";

export type StoredBooking = { id: string; status: BookingStatus; stripe_session_id: string | null };

export interface BookingStore {
  get(id: string): Promise<StoredBooking | null>;
  /** Move the booking to `to` only if its status is one of `from`. "conflict" = refused by the no-overlap constraint. */
  setStatus(id: string, from: BookingStatus[], to: BookingStatus): Promise<"updated" | "unchanged" | "conflict">;
}

export type Logger = Pick<Console, "info" | "warn" | "error">;

// Signature checks need no API key; this instance is only used for webhooks.constructEventAsync.
const verifier = new Stripe("webhook-verification-only", { httpClient: Stripe.createFetchHttpClient() });
const cryptoProvider = Stripe.createSubtleCryptoProvider();

const text = (body: string, status: number) => new Response(body, { status, headers: { "content-type": "text/plain" } });

export async function handleStripeWebhook(
  request: Request,
  deps: { webhookSecret: string | undefined; store: BookingStore; log?: Logger },
): Promise<Response> {
  const log = deps.log ?? console;
  if (!deps.webhookSecret) {
    log.error("Stripe webhook: STRIPE_WEBHOOK_SECRET is not set. See docs/LAUNCH_SETUP.md.");
    return text("Webhook not configured", 500);
  }
  const signature = request.headers.get("stripe-signature");
  if (!signature) return text("Missing signature", 400);

  // The RAW body is required for signature verification: never parse before verifying.
  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = await verifier.webhooks.constructEventAsync(body, signature, deps.webhookSecret, undefined, cryptoProvider);
  } catch {
    return text("Invalid signature", 400);
  }

  let action: "confirm" | "expire" | null = null;
  switch (event.type) {
    case "checkout.session.completed":
      action = event.data.object.payment_status === "paid" ? "confirm" : null; // async methods: wait for async_payment_succeeded
      break;
    case "checkout.session.async_payment_succeeded":
      action = "confirm";
      break;
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed":
      action = "expire";
      break;
    default:
      return text("Ignored", 200);
  }
  if (!action) return text("Nothing to do", 200);

  const session = event.data.object as Stripe.Checkout.Session;
  const bookingId = session.metadata?.["booking_id"] ?? "";
  const refundNeeded = (why: string) =>
    log.error(`PAID BUT NOT CONFIRMED — refund needed: ${why}. booking=${bookingId || "?"} session=${session.id} payment_intent=${typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? "?"} event=${event.id}`);

  try {
    const booking = UUID_RE.test(bookingId) ? await deps.store.get(bookingId) : null;
    if (!booking || booking.stripe_session_id !== session.id) {
      if (action === "confirm") refundNeeded("no booking matches this checkout session");
      else log.warn(`Stripe webhook: no booking matches session ${session.id} (${event.type})`);
      return text("No matching booking", 200);
    }

    if (action === "expire") {
      await deps.store.setStatus(booking.id, ["pending"], "expired");
      return text("OK", 200);
    }

    if (booking.status === "confirmed") return text("Already confirmed", 200); // duplicate delivery
    if (booking.status === "cancelled") {
      refundNeeded("booking was cancelled before the payment arrived");
      return text("OK", 200);
    }
    // 'expired' is included: a hold may lapse while the customer is still paying; confirm if the slot is still free.
    const result = await deps.store.setStatus(booking.id, ["pending", "expired"], "confirmed");
    if (result === "conflict") {
      refundNeeded("the time slot was taken by another booking");
    } else if (result === "unchanged") {
      const now = await deps.store.get(booking.id);
      if (now?.status !== "confirmed") refundNeeded(`booking status is '${now?.status ?? "missing"}'`);
    }
    return text("OK", 200);
  } catch (e) {
    // Database trouble: let Stripe retry later.
    log.error("Stripe webhook: database error", e);
    return text("Temporary error", 500);
  }
}
