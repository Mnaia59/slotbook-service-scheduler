import { createFileRoute } from "@tanstack/react-router";
import { handleStripeWebhook } from "@/server/stripe-webhook.server";
import { supabaseBookingStore } from "@/server/booking-store.server";
import { readEnv } from "@/lib/env.server";

// Stripe → POST /api/public/stripe-webhook. Signature verified against STRIPE_WEBHOOK_SECRET.
export const Route = createFileRoute("/api/public/stripe-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const webhookSecret = readEnv("STRIPE_WEBHOOK_SECRET");
        if (!webhookSecret) return handleStripeWebhook(request, { webhookSecret, store: unusedStore });
        let store;
        try {
          store = supabaseBookingStore();
        } catch (e) {
          console.error("Stripe webhook: database not configured", e);
          return new Response("Webhook not configured", { status: 500 });
        }
        return handleStripeWebhook(request, { webhookSecret, store });
      },
    },
  },
});

const unusedStore = {
  get: () => Promise.reject(new Error("unreachable")),
  setStatus: () => Promise.reject(new Error("unreachable")),
};
