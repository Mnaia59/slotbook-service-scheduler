import { requireAuth } from "@/lib/auth";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { toast } from "sonner";
import { ProviderShell } from "@/components/slotbook/ProviderShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError, useMyBusiness } from "@/lib/queries";
import { DAYS } from "@/lib/format";
import { dateInZone } from "@/lib/slots";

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

type DayHours = { open: boolean; start: string; end: string };
type Hours = Record<number, DayHours>;

function AvailabilityPage() {
  const queryClient = useQueryClient();
  const { data: business } = useMyBusiness();
  const key = ["availability", business?.id];
  const { data, isPending } = useQuery({
    queryKey: key,
    enabled: !!business,
    queryFn: async () => {
      const [h, o] = await Promise.all([
        supabase.from("weekly_hours").select("day, is_open, start_time, end_time").eq("business_id", business!.id),
        supabase.from("days_off").select("day").eq("business_id", business!.id).order("day"),
      ]);
      if (h.error) throw h.error;
      if (o.error) throw o.error;
      const hours: Hours = {};
      for (const r of h.data) hours[r.day] = { open: r.is_open, start: r.start_time.slice(0, 5), end: r.end_time.slice(0, 5) };
      return { hours, off: o.data.map((r) => r.day) };
    },
  });

  const [hours, setHours] = useState<Hours>({});
  const [off, setOff] = useState<string[]>([]);
  const [newOff, setNewOff] = useState("");
  useEffect(() => { if (data) { setHours(data.hours); setOff(data.off); } }, [data]);
  const update = (d: number, patch: Partial<DayHours>) => setHours((h) => {
    const cur = h[d];
    return cur ? { ...h, [d]: { ...cur, ...patch } } : h;
  });

  const save = useMutation({
    mutationFn: async () => {
      const id = business!.id;
      const results = await Promise.all(Object.entries(hours).map(([day, d]) =>
        supabase.from("weekly_hours").update({ is_open: d.open, start_time: d.start, end_time: d.end }).eq("business_id", id).eq("day", Number(day))));
      const before = data?.off ?? [];
      const added = off.filter((d) => !before.includes(d));
      const removed = before.filter((d) => !off.includes(d));
      if (added.length) results.push(await supabase.from("days_off").insert(added.map((day) => ({ business_id: id, day }))));
      if (removed.length) results.push(await supabase.from("days_off").delete().eq("business_id", id).in("day", removed));
      const failed = results.find((r) => r.error);
      if (failed?.error) throw failed.error;
    },
    onSuccess: () => { toast.success("Availability saved"); void queryClient.invalidateQueries({ queryKey: key }); },
    onError: (e) => { toast.error(friendlyError(e, "We couldn't save your availability. Please try again.")); void queryClient.invalidateQueries({ queryKey: key }); },
  });

  const onSave = () => {
    for (const { day, label } of DAYS) {
      const d = hours[day];
      if (d && (!d.start || !d.end || d.end <= d.start)) {
        toast.error(`${label}: closing time must be after opening time.`);
        return;
      }
    }
    save.mutate();
  };

  const today = business ? dateInZone(new Date(), business.time_zone) : "";

  return (
    <ProviderShell title="Availability" subtitle="Clients can only book inside these hours."
      action={<Button onClick={onSave} disabled={!data || save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>}>
      <section className="rounded-2xl border border-border bg-card p-2 sm:p-4">
        <h2 className="px-3 pt-2 font-display text-lg font-bold">Weekly hours</h2>
        {isPending ? <p className="p-3 text-sm text-muted-foreground">Loading…</p> : (
          <ul className="divide-y divide-border">
            {DAYS.map(({ day, label }) => {
              const d = hours[day];
              if (!d) return null;
              return (
                <li key={day} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3 sm:grid-cols-[160px_1fr]">
                  <label className="flex items-center gap-3 font-medium">
                    <Switch checked={d.open} onCheckedChange={(v) => update(day, { open: v })} aria-label={label + " open"} />{label}
                  </label>
                  {d.open ? (
                    <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                      <Input type="time" className="w-32" value={d.start} onChange={(e) => update(day, { start: e.target.value })} aria-label={label + " opens"} />
                      <span className="text-muted-foreground">to</span>
                      <Input type="time" className="w-32" value={d.end} onChange={(e) => update(day, { end: e.target.value })} aria-label={label + " closes"} />
                    </div>
                  ) : <span className="text-sm text-muted-foreground">Closed</span>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section className="mt-6 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-lg font-bold">Days off</h2>
        <p className="text-sm text-muted-foreground">Holidays and other dates you won't take bookings. Press Save to keep your changes.</p>
        <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newOff && !off.includes(newOff)) setOff((o) => [...o, newOff].sort()); setNewOff(""); }}>
          <Input type="date" className="w-48" min={today} value={newOff} onChange={(e) => setNewOff(e.target.value)} aria-label="Day off date" />
          <Button type="submit" variant="outline">Add day off</Button>
        </form>
        <ul className="mt-4 flex flex-wrap gap-2">
          {off.map((d) => (
            <li key={d} className="inline-flex items-center gap-1 rounded-full bg-secondary py-1 pl-3 pr-1 text-sm text-secondary-foreground">
              {new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}
              <button type="button" className="rounded-full p-1 hover:bg-background" aria-label={"Remove " + d} onClick={() => setOff((o) => o.filter((x) => x !== d))}><X className="size-3" /></button>
            </li>
          ))}
        </ul>
      </section>
    </ProviderShell>
  );
}
