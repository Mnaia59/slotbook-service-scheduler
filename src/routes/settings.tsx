import { requireAuth } from "@/lib/auth";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { ProviderShell } from "@/components/slotbook/ProviderShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { business } from "@/lib/sample-data";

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
  const [name, setName] = useState(business.name);
  const [slug, setSlug] = useState(business.slug);
  const [tz, setTz] = useState(business.timeZone);
  return (
    <ProviderShell title="Settings" subtitle="How your business appears to clients.">
      <form className="max-w-xl space-y-5 rounded-2xl border border-border bg-card p-6" onSubmit={(e) => { e.preventDefault(); toast.success("Settings saved"); }}>
        <div className="space-y-2"><Label htmlFor="bname">Business name</Label><Input id="bname" value={name} onChange={(e) => setName(e.target.value)} required /></div>
        <div className="space-y-2">
          <Label htmlFor="slug">Public link</Label>
          <div className="flex items-center overflow-hidden rounded-md border border-input focus-within:ring-1 focus-within:ring-ring">
            <span className="shrink-0 bg-muted px-3 py-2 text-sm text-muted-foreground">slotbook.app/book/</span>
            <input id="slug" className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm outline-hidden" value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} required />
          </div>
          <p className="text-xs text-muted-foreground">Lowercase letters, numbers and dashes only.</p>
        </div>
        <div className="space-y-2">
          <Label>Time zone</Label>
          <Select value={tz} onValueChange={setTz}>
            <SelectTrigger aria-label="Time zone"><SelectValue /></SelectTrigger>
            <SelectContent>{zones.map((z) => <SelectItem key={z} value={z}>{z.replace("_", " ")}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <Button type="submit">Save settings</Button>
      </form>
    </ProviderShell>
  );
}
