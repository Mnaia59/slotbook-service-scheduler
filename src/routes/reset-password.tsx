import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/slotbook/AuthCard";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  // The recovery link signs the user in from the URL, which only happens in the browser.
  ssr: false,
  head: () => ({
    meta: [
      { title: "Choose a new password — SlotBook" },
      { name: "description", content: "Set a new password for your SlotBook account." },
      { property: "og:title", content: "Choose a new password — SlotBook" },
      { property: "og:description", content: "Set a new password for your SlotBook account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Page,
});

const LINK_PROBLEM = "This reset link is invalid or has expired. Please request a new one.";

function Page() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    // Give the client a moment to read the recovery token from the URL.
    const t = setTimeout(() => {
      void supabase.auth.getSession().then(({ data: s }) => setReady((r) => r ?? !!s.session));
    }, 1500);
    return () => { clearTimeout(t); data.subscription.unsubscribe(); };
  }, []);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password") ?? "");
    if (password.length < 8) return setError("Use a password with at least 8 characters.");
    if (password !== String(f.get("confirm") ?? "")) return setError("The two passwords don't match.");
    setBusy(true); setError("");
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError("We couldn't update your password. " + LINK_PROBLEM);
    await supabase.auth.signOut();
    void navigate({ to: "/login" });
  };

  const footer = <><Link to="/forgot-password" className="font-medium text-primary hover:underline">Request a new link</Link></>;
  if (ready === false) {
    return <AuthCard title="Link not valid" subtitle={LINK_PROBLEM} footer={footer}><span /></AuthCard>;
  }

  return (
    <AuthCard title="Choose a new password" subtitle="After saving, log in with your new password." footer={footer}>
      <form className="space-y-4" onSubmit={(e) => void onSubmit(e)}>
        <div className="space-y-2"><Label htmlFor="password">New password</Label><Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} /></div>
        <div className="space-y-2"><Label htmlFor="confirm">Repeat new password</Label><Input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={8} maxLength={72} /></div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" size="lg" disabled={busy || !ready}>{busy ? "Saving…" : ready ? "Save new password" : "Checking link…"}</Button>
      </form>
    </AuthCard>
  );
}
