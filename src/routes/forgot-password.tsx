import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/slotbook/AuthCard";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Reset your password — SlotBook" },
      { name: "description", content: "Get a link to choose a new password." },
      { property: "og:title", content: "Reset your password — SlotBook" },
      { property: "og:description", content: "Get a link to choose a new password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    setBusy(true);
    // The result is ignored on purpose: the same message is shown whether or not the account exists.
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` }).catch(() => undefined);
    setBusy(false);
    setDone(true);
  };

  if (done) {
    return (
      <AuthCard title="Check your email" subtitle="If an account exists for that email, we've sent a link to choose a new password."
        footer={<><Link to="/login" className="font-medium text-primary hover:underline">Back to log in</Link></>}>
        <MailCheck className="mx-auto size-12 text-primary" />
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Forgot your password?" subtitle="Enter your email and we'll send you a reset link."
      footer={<>Remembered it? <Link to="/login" className="font-medium text-primary hover:underline">Log in</Link></>}>
      <form className="space-y-4" onSubmit={(e) => void onSubmit(e)}>
        <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></div>
        <Button type="submit" className="w-full" size="lg" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</Button>
      </form>
    </AuthCard>
  );
}
