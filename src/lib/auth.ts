import { redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

/**
 * beforeLoad guard for provider pages. Those routes use `ssr: false`, so this runs in the browser
 * where the session lives. It only gates the UI: the data itself is protected by RLS.
 */
export async function requireAuth({ location }: { location: { href: string } }) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) {
    throw redirect({ to: "/login", search: { redirect: location.href } });
  }
}
