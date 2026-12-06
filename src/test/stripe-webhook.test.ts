// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import Stripe from "stripe";
import { handleStripeWebhook, type BookingStore, type StoredBooking } from "@/server/stripe-webhook.server";
import type { BookingStatus } from "@/integrations/supabase/database";

// FAKE values for tests only.
const SECRET = "whsec_fake_secret_for_unit_tests_only";
const BOOKING_ID = "11111111-2222-4333-8444-555555555555";
const SESSION_ID = "cs_test_fakeSession1234567890";
const stripe = new Stripe("sk_test_fake_key_for_unit_tests", { httpClient: Stripe.createFetchHttpClient() });

function memoryStore(initial: StoredBooking[], opts: { conflictOnConfirm?: boolean } = {}) {
  const rows = new Map(initial.map((b) => [b.id, { ...b }]));
  const store: BookingStore = {
    get: vi.fn(async (id: string) => { const b = rows.get(id); return b ? { ...b } : null; }),
    setStatus: vi.fn(async (id: string, from: BookingStatus[], to: BookingStatus) => {
      const b = rows.get(id);
      if (!b || !from.includes(b.status)) return "unchanged" as const;
      if (to === "confirmed" && opts.conflictOnConfirm) return "conflict" as const;
      b.status = to;
      return "updated" as const;
    }),
  };
  return { store, rows };
}

const pending = (): StoredBooking => ({ id: BOOKING_ID, status: "pending", stripe_session_id: SESSION_ID });
const silentLog = () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() });

function event(type: string, session: Record<string, unknown> = {}, id = "evt_test_1") {
  return JSON.stringify({
    id, object: "event", type, api_version: "2025-01-01", created: Math.floor(Date.now() / 1000), livemode: false,
    pending_webhooks: 1, request: { id: null, idempotency_key: null },
    data: { object: { id: SESSION_ID, object: "checkout.session", payment_status: "paid", payment_intent: "pi_test_fake", metadata: { booking_id: BOOKING_ID }, ...session } },
  });
}

function request(payload: string, signature: string | null) {
  const headers = new Headers({ "content-type": "application/json" });
  if (signature !== null) headers.set("stripe-signature", signature);
  return new Request("http://localhost/api/public/stripe-webhook", { method: "POST", body: payload, headers });
}
const signed = (payload: string, secret = SECRET) => request(payload, stripe.webhooks.generateTestHeaderString({ payload, secret }));

describe("Stripe webhook", () => {
  it("returns 400 without a signature", async () => {
    const { store } = memoryStore([pending()]);
    const res = await handleStripeWebhook(request(event("checkout.session.completed"), null), { webhookSecret: SECRET, store, log: silentLog() });
    expect(res.status).toBe(400);
    expect(store.setStatus).not.toHaveBeenCalled();
  });

  it("returns 400 with a wrong signature", async () => {
    const { store, rows } = memoryStore([pending()]);
    const res = await handleStripeWebhook(signed(event("checkout.session.completed"), "whsec_some_other_fake_secret"), { webhookSecret: SECRET, store, log: silentLog() });
    expect(res.status).toBe(400);
    expect(rows.get(BOOKING_ID)?.status).toBe("pending");
  });

  it("returns 500 when the webhook secret is not configured", async () => {
    const { store } = memoryStore([pending()]);
    const res = await handleStripeWebhook(signed(event("checkout.session.completed")), { webhookSecret: undefined, store, log: silentLog() });
    expect(res.status).toBe(500);
    expect(store.get).not.toHaveBeenCalled();
  });

  it("confirms the booking on a paid checkout.session.completed", async () => {
    const { store, rows } = memoryStore([pending()]);
    const res = await handleStripeWebhook(signed(event("checkout.session.completed")), { webhookSecret: SECRET, store, log: silentLog() });
    expect(res.status).toBe(200);
    expect(rows.get(BOOKING_ID)?.status).toBe("confirmed");
  });

  it("does not confirm an unpaid (async) completed session", async () => {
    const { store, rows } = memoryStore([pending()]);
    const res = await handleStripeWebhook(signed(event("checkout.session.completed", { payment_status: "unpaid" })), { webhookSecret: SECRET, store, log: silentLog() });
    expect(res.status).toBe(200);
    expect(rows.get(BOOKING_ID)?.status).toBe("pending");
  });

  it("expires a pending booking on checkout.session.expired", async () => {
    const { store, rows } = memoryStore([pending()]);
    const res = await handleStripeWebhook(signed(event("checkout.session.expired", { payment_status: "unpaid" })), { webhookSecret: SECRET, store, log: silentLog() });
    expect(res.status).toBe(200);
    expect(rows.get(BOOKING_ID)?.status).toBe("expired");
  });

  it("does not expire a confirmed booking", async () => {
    const { store, rows } = memoryStore([{ ...pending(), status: "confirmed" }]);
    await handleStripeWebhook(signed(event("checkout.session.expired")), { webhookSecret: SECRET, store, log: silentLog() });
    expect(rows.get(BOOKING_ID)?.status).toBe("confirmed");
  });

  it("is idempotent: the same event twice gives the same result", async () => {
    const { store, rows } = memoryStore([pending()]);
    const payload = event("checkout.session.completed");
    const log = silentLog();
    const first = await handleStripeWebhook(signed(payload), { webhookSecret: SECRET, store, log });
    const second = await handleStripeWebhook(signed(payload), { webhookSecret: SECRET, store, log });
    expect([first.status, second.status]).toEqual([200, 200]);
    expect(rows.get(BOOKING_ID)?.status).toBe("confirmed");
    expect(log.error).not.toHaveBeenCalled();
  });

  it("ignores a booking whose stripe_session_id does not match", async () => {
    const { store, rows } = memoryStore([{ ...pending(), stripe_session_id: "cs_test_someOtherSession123" }]);
    const log = silentLog();
    const res = await handleStripeWebhook(signed(event("checkout.session.completed")), { webhookSecret: SECRET, store, log });
    expect(res.status).toBe(200);
    expect(rows.get(BOOKING_ID)?.status).toBe("pending");
    expect(log.error).toHaveBeenCalledWith(expect.stringContaining("PAID BUT NOT CONFIRMED"));
  });

  it("logs PAID BUT NOT CONFIRMED and returns 200 when the slot was taken", async () => {
    const { store, rows } = memoryStore([{ ...pending(), status: "expired" }], { conflictOnConfirm: true });
    const log = silentLog();
    const res = await handleStripeWebhook(signed(event("checkout.session.async_payment_succeeded")), { webhookSecret: SECRET, store, log });
    expect(res.status).toBe(200);
    expect(rows.get(BOOKING_ID)?.status).toBe("expired");
    expect(log.error).toHaveBeenCalledWith(expect.stringContaining("PAID BUT NOT CONFIRMED — refund needed"));
  });

  it("returns 500 so Stripe retries when the database fails", async () => {
    const store: BookingStore = { get: vi.fn().mockRejectedValue(new Error("db down")), setStatus: vi.fn() };
    const res = await handleStripeWebhook(signed(event("checkout.session.completed")), { webhookSecret: SECRET, store, log: silentLog() });
    expect(res.status).toBe(500);
  });
});
