// Server functions callable from the browser. Handlers run only on the server; their imports of
// *.server.ts modules are stripped from the client bundle by TanStack Start.
import { createServerFn } from "@tanstack/react-start";
import type { CheckoutRequest } from "@/lib/booking-input";
import { createDepositCheckoutImpl, getOrigin } from "./booking.server";

/** Starts a deposit payment: re-validates everything on the server, holds the slot, returns the Stripe URL. */
export const createDepositCheckout = createServerFn({ method: "POST" })
  // Typed for callers only; the handler validates the raw value itself.
  .inputValidator((data: CheckoutRequest) => data)
  .handler(async ({ data }) => createDepositCheckoutImpl(data, getOrigin()));
