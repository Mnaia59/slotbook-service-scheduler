import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/slotbook/AuthCard";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Create account — SlotBook" },
      { name: "description", content: "Start taking bookings in minutes." },
      { property: "og:title", content: "Create account — SlotBook" },
      { property: "og:description", content: "Start taking bookings in minutes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const businessName = String(f.get("business") ?? "").trim();
    const password = String(f.get("password") ?? "");
    if (!businessName) return setError("Please enter your business name.");
    if (password.length < 8) return setError("Use a password with at least 8 characters.");
    setBusy(true); setError("");
    const { error: err } = await supabase.auth.signUp({
      email: String(f.get("email") ?? "").trim(),
      password,
      options: { data: { business_name: businessName }, emailRedirectTo: `${window.location.origin}/login` },
    });
    setBusy(false);
    // Generic message only: never reveal whether the email already has an account.
    if (err) return setError("We couldn't create your account. Please check your details and try again.");
    setDone(true);
  };

  if (done) {
    return (
      <AuthCard title="Check your email to confirm your account" subtitle="We've sent you a link. Open it to finish creating your account, then log in."
        footer={<>Confirmed already? <Link to="/login" className="font-medium text-primary hover:underline">Log in</Link></>}>
        <MailCheck className="mx-auto size-12 text-primary" />
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Create your account" subtitle="Start taking bookings in minutes." footer={<>Already have an account? <Link to="/login" className="font-medium text-primary hover:underline">Log in</Link></>}>
      <form className="space-y-4" onSubmit={onSubmit}>
        <div className="space-y-2"><Label htmlFor="business">Business name</Label><Input id="business" name="business" required maxLength={100} placeholder="Bright Minds Tutoring" /></div>
        <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></div>
        <div className="space-y-2"><Label htmlFor="password">Password</Label><Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} /></div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" size="lg" disabled={busy}>{busy ? "Creating account…" : "Create account"}</Button>
      </form>
    </AuthCard>
  );
}
