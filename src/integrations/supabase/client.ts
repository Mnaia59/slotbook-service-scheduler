import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database";

// Public values: the URL and publishable key are safe in browser code. Data is protected by RLS.
// Never put the service role key (or any other secret) in this file.
export const SUPABASE_URL = "https://msmxhxsrdgnhjbalppli.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_zm8b19RnQBd0Gaf3IyxPag_8NBCZe_e";

const isBrowser = typeof window !== "undefined";

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    // Sessions only live in the browser; during SSR this client is used anonymously for public reads.
    persistSession: isBrowser,
    autoRefreshToken: isBrowser,
    detectSessionInUrl: isBrowser,
    ...(isBrowser ? { storage: window.localStorage } : {}),
  },
});
