// SERVER ONLY: booking + payment logic behind the server functions in booking.functions.ts.
import { getRequest } from "@tanstack/react-start/server";
import { getSupabaseAdmin } from "@/integrations/supabase/client.server";
import { getStripe } from "@/lib/stripe.server";
import { readEnv } from "@/lib/env.server";
import { isSlug, parseCheckoutInput, slotRejection, STRIPE_SESSION_RE, UUID_RE, type Result } from "@/lib/booking-input";
import { checkSlot, timeInZone, type DayHours } from "@/lib/slots";
import { resolveSiteOrigin } from "@/lib/site-origin";

export const HOLD_MINUTES = 30;
const MIN = 60_000;

/** Origin for Stripe success/cancel links in the current environment. See resolveSiteOrigin. */
export function getOrigin(): string {
  // Production if either the runtime says so or this is a production build (workers may not set NODE_ENV).
  const production = readEnv("NODE_ENV") === "production" || import.meta.env.PROD;
  return resolveSiteOrigin({ siteUrl: readEnv("SITE_URL"), production, requestUrl: production ? undefined : safeRequestUrl() });
}

function safeRequestUrl() {
  try { return getRequest().url; } catch { return undefined; }
}

const fail = (error: string) => ({ ok: false as const, error });
const GENERIC = "We couldn't start the payment. Please try again.";

export async function createDepositCheckoutImpl(raw: unknown, origin: string, now = new Date()): Promise<Result<{ url: string }>> {
  const parsed = parseCheckoutInput(raw);
  if (!parsed.ok) return parsed;
  const input = parsed.value;

  // Both throw clear server errors if their secrets are missing: never fail open.
  const db = getSupabaseAdmin();
  const stripe = getStripe();

  const { data: biz, error: bizErr } = await db.from("businesses")
    .select("id, name, slug, time_zone, currency").eq("slug", input.slug).maybeSingle();
  if (bizErr) throw bizErr;
  if (!biz) return fail("This booking page doesn't exist.");

  // Price, deposit, duration and currency always come from the database.
  const { data: svc, error: svcErr } = await db.from("services")
    .select("id, name, duration_min, deposit_cents").eq("id", input.serviceId).eq("business_id", biz.id).eq("active", true).maybeSingle();
  if (svcErr) throw svcErr;
  if (!svc) return fail("This service is no longer available. Please choose another one.");
  if (svc.deposit_cents <= 0) return fail("This service doesn't take online deposits. Please contact the business.");

  const [hoursRes, offRes] = await Promise.all([
    db.from("weekly_hours").select("day, is_open, start_time, end_time").eq("business_id", biz.id),
    db.from("days_off").select("day").eq("business_id", biz.id),
  ]);
  if (hoursRes.error) throw hoursRes.error;
  if (offRes.error) throw offRes.error;
  const hours = hoursRes.data.map((h): DayHours => ({ day: h.day, isOpen: h.is_open, start: h.start_time.slice(0, 5), end: h.end_time.slice(0, 5) }));

  const slot = checkSlot({ start: input.start, timeZone: biz.time_zone, hours, daysOff: offRes.data.map((d) => d.day), durationMin: svc.duration_min, now });
  if (!slot.ok) return fail(slotRejection[slot.reason]);

  // Free slots held by abandoned checkouts.
  const { error: expErr } = await db.from("bookings").update({ status: "expired" })
    .eq("business_id", biz.id).eq("status", "pending").lt("expires_at", now.toISOString());
  if (expErr) throw expErr;

  const holdUntil = new Date(now.getTime() + HOLD_MINUTES * MIN);
  const { data: booking, error: insErr } = await db.from("bookings").insert({
    business_id: biz.id, service_id: svc.id,
    customer_name: input.name, customer_email: input.email, customer_phone: input.phone,
    starts_at: input.start.toISOString(), ends_at: slot.end.toISOString(),
    status: "pending", deposit_cents: svc.deposit_cents, expires_at: holdUntil.toISOString(),
  }).select("id").single();
  if (insErr) {
    if (insErr.code === "23P01") return fail("This time was just taken, please pick another one.");
    throw insErr;
  }

  const release = async () => {
    await db.from("bookings").update({ status: "expired" }).eq("id", booking.id).eq("status", "pending");
  };

  let session;
  try {
    session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{
        quantity: 1,
        price_data: {
          currency: biz.currency,
          unit_amount: svc.deposit_cents,
          product_data: { name: svc.name, description: `Deposit · ${biz.name} · ${slot.date} ${slot.time} (${biz.time_zone})` },
        },
      }],
      customer_email: input.email,
      client_reference_id: booking.id,
      metadata: { booking_id: booking.id },
      payment_intent_data: { metadata: { booking_id: booking.id } },
      // Stripe requires at least 30 minutes; one extra minute absorbs request latency.
      expires_at: Math.floor((now.getTime() + (HOLD_MINUTES + 1) * MIN) / 1000),
      success_url: `${origin}/booking/confirmed?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/booking/cancelled?booking=${encodeURIComponent(booking.id)}&slug=${encodeURIComponent(biz.slug)}`,
    });
  } catch (e) {
    console.error("Stripe checkout session creation failed", e);
    await release();
    return fail(GENERIC);
  }

  const { error: saveErr } = await db.from("bookings").update({ stripe_session_id: session.id }).eq("id", booking.id);
  if (saveErr || !session.url) {
    console.error("Could not attach Stripe session to booking", booking.id, saveErr);
    await stripe.checkout.sessions.expire(session.id).catch(() => undefined);
    await release();
    return fail(GENERIC);
  }
  return { ok: true, url: session.url };
}

export type PublicBookingStatus =
  | { found: false }
  | { found: true; status: "pending" | "confirmed" | "cancelled" | "expired"; serviceName: string; businessName: string; date: string; time: string };

/** What the confirmation page may show for a checkout session: nothing about the customer. */
export async function getBookingBySessionImpl(sessionId: unknown): Promise<PublicBookingStatus> {
  if (typeof sessionId !== "string" || !STRIPE_SESSION_RE.test(sessionId)) return { found: false };
  const db = getSupabaseAdmin();
  const { data: b, error } = await db.from("bookings")
    .select("status, starts_at, business_id, service_id").eq("stripe_session_id", sessionId).maybeSingle();
  if (error) throw error;
  if (!b) return { found: false };
  const [biz, svc] = await Promise.all([
    db.from("businesses").select("name, time_zone").eq("id", b.business_id).single(),
    db.from("services").select("name").eq("id", b.service_id).single(),
  ]);
  if (biz.error) throw biz.error;
  if (svc.error) throw svc.error;
  const start = new Date(b.starts_at);
  return {
    found: true,
    status: b.status,
    serviceName: svc.data.name,
    businessName: biz.data.name,
    date: start.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: biz.data.time_zone }),
    time: `${timeInZone(start, biz.data.time_zone)} (${biz.data.time_zone.replace(/_/g, " ")})`,
  };
}

export type ReleaseResult = { released: boolean; state: "released" | "not_pending" | "paid" | "not_found" };

/**
 * Customer came back from Stripe without paying: if the booking (matched by id AND business slug) is still
 * pending, expire its Checkout Session and the booking so the slot is free again.
 */
export async function releasePendingBookingImpl(raw: unknown): Promise<ReleaseResult> {
  const r = (raw && typeof raw === "object" ? raw : {}) as { bookingId?: unknown; slug?: unknown };
  const bookingId = typeof r.bookingId === "string" ? r.bookingId : "";
  const slug = typeof r.slug === "string" ? r.slug : "";
  if (!UUID_RE.test(bookingId) || !isSlug(slug)) return { released: false, state: "not_found" };

  const db = getSupabaseAdmin();
  const { data: biz, error: bizErr } = await db.from("businesses").select("id").eq("slug", slug).maybeSingle();
  if (bizErr) throw bizErr;
  if (!biz) return { released: false, state: "not_found" };
  const { data: booking, error } = await db.from("bookings")
    .select("id, status, stripe_session_id").eq("id", bookingId).eq("business_id", biz.id).maybeSingle();
  if (error) throw error;
  if (!booking) return { released: false, state: "not_found" };
  if (booking.status !== "pending") return { released: false, state: "not_pending" };

  if (booking.stripe_session_id) {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(booking.stripe_session_id);
    // Paid (or paying) in the meantime: leave it for the webhook to confirm.
    if (session.status === "complete") return { released: false, state: "paid" };
    if (session.status === "open") {
      try {
        await stripe.checkout.sessions.expire(session.id);
      } catch (e) {
        const again = await stripe.checkout.sessions.retrieve(session.id);
        if (again.status !== "expired") { console.error("Could not expire checkout session", session.id, e); return { released: false, state: "paid" }; }
      }
    }
  }
  const { error: upErr } = await db.from("bookings").update({ status: "expired" }).eq("id", booking.id).eq("status", "pending");
  if (upErr) throw upErr;
  return { released: true, state: "released" };
}
