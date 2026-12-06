import { requireAuth } from "@/lib/auth";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ProviderShell } from "@/components/slotbook/ProviderShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError, myBusinessKey, useMyBusiness } from "@/lib/queries";
import { CURRENCIES, slugError } from "@/lib/format";

export const Route = createFileRoute("/settings")({
  // Private page: render in the browser, where the session lives, and send logged-out users to /login.
  ssr: false,
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Settings — SlotBook" },
      { name: "description", content: "Business name, booking link and time zone." },
      { property: "og:title", content: "Settings — SlotBook" },
      { property: "og:description", content: "Business name, booking link and time zone." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

const zones = ["Europe/London", "Europe/Paris", "Europe/Berlin", "Africa/Casablanca", "America/New_York", "America/Chicago", "America/Los_Angeles", "Asia/Dubai", "Asia/Tokyo", "Australia/Sydney"];

function SettingsPage() {
  const queryClient = useQueryClient();
  const { data: business } = useMyBusiness();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [tz, setTz] = useState("Europe/London");
  const [currency, setCurrency] = useState("gbp");
  const [error, setError] = useState("");
  useEffect(() => {
    if (business) { setName(business.name); setSlug(business.slug); setTz(business.time_zone); setCurrency(business.currency); }
  }, [business]);

  const save = useMutation({
    mutationFn: async (v: { name: string; slug: string; time_zone: string; currency: string }) => {
      const { error: err } = await supabase.from("businesses").update(v).eq("id", business!.id);
      if (err) throw err;
    },
    onSuccess: () => { toast.success("Settings saved"); void queryClient.invalidateQueries({ queryKey: myBusinessKey }); },
    onError: (e) => {
      const code = typeof e === "object" && e && "code" in e ? (e as { code: unknown }).code : "";
      setError(code === "23505" ? "That public link is already taken. Try another one." : friendlyError(e, "We couldn't save your settings. Please try again."));
    },
  });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n || n.length > 100) return setError("Business name must be between 1 and 100 characters.");
    const se = slugError(slug);
    if (se) return setError("Public link: " + se);
    setError("");
    save.mutate({ name: n, slug, time_zone: tz, currency });
  };

  const tzOptions = zones.includes(tz) ? zones : [tz, ...zones];

  return (
    <ProviderShell title="Settings" subtitle="How your business appears to clients.">
      <form className="max-w-xl space-y-5 rounded-2xl border border-border bg-card p-6" onSubmit={onSubmit}>
        <div className="space-y-2"><Label htmlFor="bname">Business name</Label><Input id="bname" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required /></div>
        <div className="space-y-2">
          <Label htmlFor="slug">Public link</Label>
          <div className="flex items-center overflow-hidden rounded-md border border-input focus-within:ring-1 focus-within:ring-ring">
            <span className="shrink-0 bg-muted px-3 py-2 text-sm text-muted-foreground">slotbook.app/book/</span>
            <input id="slug" className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm outline-hidden" value={slug} maxLength={60}
              onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} required />
          </div>
          <p className="text-xs text-muted-foreground">Lowercase letters, numbers and dashes only (3–60 characters).</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Time zone</Label>
            <Select value={tz} onValueChange={setTz}>
              <SelectTrigger aria-label="Time zone"><SelectValue /></SelectTrigger>
              <SelectContent>{tzOptions.map((z) => <SelectItem key={z} value={z}>{z.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Currency</Label>
            <Select value={currency} onValueChange={setCurrency}>
              <SelectTrigger aria-label="Currency"><SelectValue /></SelectTrigger>
              <SelectContent>{(CURRENCIES as readonly string[]).concat(CURRENCIES.includes(currency as never) ? [] : [currency]).map((c) => <SelectItem key={c} value={c}>{c.toUpperCase()}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={!business || save.isPending}>{save.isPending ? "Saving…" : "Save settings"}</Button>
      </form>
    </ProviderShell>
  );
}
