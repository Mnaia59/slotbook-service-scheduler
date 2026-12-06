import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { BusinessRow } from "@/integrations/supabase/database";

export const myBusinessKey = ["my-business"] as const;

/** The logged-in owner's business (created by the signup trigger). */
export function useMyBusiness() {
  return useQuery({
    queryKey: myBusinessKey,
    queryFn: async (): Promise<BusinessRow> => {
      const { data: auth } = await supabase.auth.getSession();
      const userId = auth.session?.user.id;
      if (!userId) throw new Error("Not logged in");
      const { data, error } = await supabase.from("businesses").select("*").eq("owner_id", userId).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("No business found for this account");
      return data;
    },
    staleTime: 60_000,
  });
}

/** Turn a Supabase/Postgres error into a short message for the owner. */
export function friendlyError(error: unknown, fallback = "Something went wrong. Please try again.") {
  const code = typeof error === "object" && error && "code" in error ? String((error as { code: unknown }).code) : "";
  if (code === "23505") return "That value is already taken.";
  if (code === "23514") return "Some values are not allowed. Check the form and try again.";
  if (code === "22023") return "That time zone isn't supported.";
  if (code === "42501") return "You don't have permission to do that.";
  return fallback;
}
