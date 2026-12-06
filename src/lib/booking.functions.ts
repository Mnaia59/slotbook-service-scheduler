// Server functions callable from the browser (must live outside src/server/, which the client may not import).
// Handlers run only on the server; their imports of
// *.server.ts modules are stripped from the client bundle by TanStack Start.
import { createServerFn } from "@tanstack/react-start";
import type { CheckoutRequest } from "@/lib/booking-input";
import { createDepositCheckoutImpl, getBookingBySessionImpl, getOrigin, releasePendingBookingImpl } from "@/server/booking.server";

/** Starts a deposit payment: re-validates everything on the server, holds the slot, returns the Stripe URL. */
export const createDepositCheckout = createServerFn({ method: "POST" })
  // Typed for callers only; the handler validates the raw value itself.
  .inputValidator((data: CheckoutRequest) => data)
  .handler(async ({ data }) => createDepositCheckoutImpl(data, getOrigin()));

/** Status of the booking behind a Checkout Session, for the confirmation page. */
export const getBookingBySession = createServerFn({ method: "GET" })
  .inputValidator((data: { sessionId: string }) => data)
  .handler(async ({ data }) => getBookingBySessionImpl((data as { sessionId?: unknown } | null)?.sessionId));

/** Frees the slot of an unpaid booking when the customer cancels at checkout. */
export const releasePendingBooking = createServerFn({ method: "POST" })
  .inputValidator((data: { bookingId: string; slug: string }) => data)
  .handler(async ({ data }) => releasePendingBookingImpl(data));
