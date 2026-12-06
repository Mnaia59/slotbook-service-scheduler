import { requireAuth } from "@/lib/auth";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { ProviderShell } from "@/components/slotbook/ProviderShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { DAYS, weeklyHours, daysOff as initialOff, type DayKey, type DayHours } from "@/lib/sample-data";

export const Route = createFileRoute("/availability")({
  // Private page: render in the browser, where the session lives, and send logged-out users to /login.
  ssr: false,
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Availability — SlotBook" },
      { name: "description", content: "Set your weekly opening hours and days off." },
      { property: "og:title", content: "Availability — SlotBook" },
      { property: "og:description", content: "Set your weekly opening hours and days off." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AvailabilityPage,
});

function AvailabilityPage() {
  const [hours, setHours] = useState<Record<DayKey, DayHours>>(weeklyHours);
  const [off, setOff] = useState<string[]>(initialOff);
  const [newOff, setNewOff] = useState("");
  const update = (k: DayKey, patch: Partial<DayHours>) => setHours((h) => ({ ...h, [k]: { ...h[k], ...patch } }));

  return (
    <ProviderShell title="Availability" subtitle="Clients can only book inside these hours." action={<Button onClick={() => toast.success("Availability saved")}>Save</Button>}>
      <section className="rounded-2xl border border-border bg-card p-2 sm:p-4">
        <h2 className="px-3 pt-2 font-display text-lg font-bold">Weekly hours</h2>
        <ul className="divide-y divide-border">
          {DAYS.map(({ key, label }) => {
            const d = hours[key];
            return (
              <li key={key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3 sm:grid-cols-[160px_1fr]">
                <label className="flex items-center gap-3 font-medium">
                  <Switch checked={d.open} onCheckedChange={(v) => update(key, { open: v })} aria-label={label + " open"} />{label}
                </label>
                {d.open ? (
                  <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                    <Input type="time" className="w-32" value={d.start} onChange={(e) => update(key, { start: e.target.value })} aria-label={label + " opens"} />
                    <span className="text-muted-foreground">to</span>
                    <Input type="time" className="w-32" value={d.end} onChange={(e) => update(key, { end: e.target.value })} aria-label={label + " closes"} />
                  </div>
                ) : <span className="text-sm text-muted-foreground">Closed</span>}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="mt-6 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-lg font-bold">Days off</h2>
        <p className="text-sm text-muted-foreground">Holidays and other dates you won't take bookings.</p>
        <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newOff && !off.includes(newOff)) setOff((o) => [...o, newOff].sort()); setNewOff(""); }}>
          <Input type="date" className="w-48" value={newOff} onChange={(e) => setNewOff(e.target.value)} aria-label="Day off date" />
          <Button type="submit" variant="outline">Add day off</Button>
        </form>
        <ul className="mt-4 flex flex-wrap gap-2">
          {off.map((d) => (
            <li key={d} className="inline-flex items-center gap-1 rounded-full bg-secondary py-1 pl-3 pr-1 text-sm text-secondary-foreground">
              {new Date(d + "T00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
              <button type="button" className="rounded-full p-1 hover:bg-background" aria-label={"Remove " + d} onClick={() => setOff((o) => o.filter((x) => x !== d))}><X className="size-3" /></button>
            </li>
          ))}
        </ul>
      </section>
    </ProviderShell>
  );
}
