// SERVER ONLY. Never import this file from components or anything the browser loads:
// only from *.server.ts modules that run inside server functions / server routes.
// The service role key bypasses RLS, so this client must never reach the browser.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database";
import { SUPABASE_URL } from "./client";
import { requireEnv } from "@/lib/env.server";

let admin: SupabaseClient<Database> | undefined;

/** Supabase client with the service role. Throws (fails closed) when SUPABASE_SERVICE_ROLE_KEY is missing. */
export function getSupabaseAdmin(): SupabaseClient<Database> {
  if (typeof window !== "undefined") {
    throw new Error("getSupabaseAdmin() must only run on the server.");
  }
  const key = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
  admin ??= createClient<Database>(SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return admin;
}
