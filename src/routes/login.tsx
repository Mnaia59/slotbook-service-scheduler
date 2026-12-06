import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/slotbook/AuthCard";
import { supabase } from "@/integrations/supabase/client";
import { safeRedirect } from "@/lib/format";

export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => {
    const r = safeRedirect(s["redirect"]);
    return r ? { redirect: r } : {};
  },
  head: () => ({
    meta: [
      { title: "Log in — SlotBook" },
      { name: "description", content: "Log in to manage your bookings." },
      { property: "og:title", content: "Log in — SlotBook" },
      { property: "og:description", content: "Log in to manage your bookings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { redirect } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError("");
    const { error: err } = await supabase.auth.signInWithPassword({ email: String(f.get("email") ?? "").trim(), password: String(f.get("password") ?? "") });
    setBusy(false);
    if (err) {
      // Same message for every failure: never reveal whether an account exists.
      setError("We couldn't log you in. Check your email and password, and that you've confirmed your email.");
      return;
    }
    queryClient.clear();
    if (redirect) router.history.push(redirect);
    else void navigate({ to: "/dashboard" });
  };

  return (
    <AuthCard title="Welcome back" subtitle="Log in to manage your bookings." footer={<>New to SlotBook? <Link to="/signup" className="font-medium text-primary hover:underline">Create an account</Link></>}>
      <form className="space-y-4" onSubmit={onSubmit}>
        <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></div>
        <div className="space-y-2"><div className="flex items-center justify-between"><Label htmlFor="password">Password</Label><Link to="/forgot-password" className="text-sm text-primary hover:underline">Forgot password?</Link></div><Input id="password" name="password" type="password" autoComplete="current-password" required maxLength={72} /></div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" size="lg" disabled={busy}>{busy ? "Logging in…" : "Log in"}</Button>
      </form>
    </AuthCard>
  );
}
