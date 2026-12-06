// SERVER ONLY: BookingStore backed by Supabase with the service role.
import { getSupabaseAdmin } from "@/integrations/supabase/client.server";
import type { BookingStore } from "./stripe-webhook.server";

export function supabaseBookingStore(): BookingStore {
  const db = getSupabaseAdmin();
  return {
    async get(id) {
      const { data, error } = await db.from("bookings").select("id, status, stripe_session_id").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
    async setStatus(id, from, to) {
      const { data, error } = await db.from("bookings").update({ status: to }).eq("id", id).in("status", from).select("id");
      if (error) {
        if (error.code === "23P01") return "conflict"; // exclusion_violation: slot overlaps another active booking
        throw error;
      }
      return data.length ? "updated" : "unchanged";
    },
  };
}
