import { requireAuth } from "@/lib/auth";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, CalendarClock, Wallet } from "lucide-react";
import { ProviderShell } from "@/components/slotbook/ProviderShell";
import { supabase } from "@/integrations/supabase/client";
import type { BookingRow } from "@/integrations/supabase/database";
import { useMyBusiness } from "@/lib/queries";
import { money } from "@/lib/format";
import { dateInZone, timeInZone, zonedTimeToUtc } from "@/lib/slots";

export const Route = createFileRoute("/dashboard")({
  // Private page: render in the browser, where the session lives, and send logged-out users to /login.
  ssr: false,
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Dashboard — SlotBook" },
      { name: "description", content: "Today's bookings, upcoming bookings and deposits." },
      { property: "og:title", content: "Dashboard — SlotBook" },
      { property: "og:description", content: "Today's bookings, upcoming bookings and deposits." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

type Row = Pick<BookingRow, "id" | "customer_name" | "starts_at" | "ends_at" | "deposit_cents"> & {
  services: { name: string; duration_min: number } | null;
};

function BookingRowItem({ b, tz, currency, showDate }: { b: Row; tz: string; currency: string; showDate?: boolean }) {
  const start = new Date(b.starts_at);
  const date = start.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: tz });
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 py-3">
      <span className="rounded-lg bg-secondary px-3 py-2 text-center font-display text-sm font-bold text-secondary-foreground">
        {showDate ? date + " · " : ""}{timeInZone(start, tz)}
      </span>
      <div className="min-w-0"><p className="truncate font-medium">{b.customer_name}</p><p className="truncate text-sm text-muted-foreground">{b.services?.name} · {b.services?.duration_min} min</p></div>
      <span className="text-sm font-medium text-primary">{money(b.deposit_cents, currency)}</span>
    </li>
  );
}

function Dashboard() {
  const { data: business } = useMyBusiness();
  const tz = business?.time_zone ?? "Europe/London";
  const currency = business?.currency ?? "gbp";

  const { data, isPending, error } = useQuery({
    queryKey: ["dashboard", business?.id, tz],
    enabled: !!business,
    queryFn: async () => {
      const today = dateInZone(new Date(), tz);
      const startOfToday = zonedTimeToUtc(today, "00:00", tz) ?? new Date(Date.now() - 864e5);
      const [list, totals] = await Promise.all([
        supabase.from("bookings")
          .select("id, customer_name, starts_at, ends_at, deposit_cents, services(name, duration_min)")
          .eq("business_id", business!.id).eq("status", "confirmed")
          .gte("starts_at", startOfToday.toISOString())
          .order("starts_at").limit(200),
        supabase.from("bookings").select("deposit_cents").eq("business_id", business!.id).eq("status", "confirmed"),
      ]);
      if (list.error) throw list.error;
      if (totals.error) throw totals.error;
      const rows = (list.data ?? []) as unknown as Row[];
      return {
        today: rows.filter((b) => dateInZone(new Date(b.starts_at), tz) === today),
        upcoming: rows.filter((b) => dateInZone(new Date(b.starts_at), tz) > today),
        total: (totals.data ?? []).reduce((a, b) => a + b.deposit_cents, 0),
      };
    },
  });

  const today = data?.today ?? [];
  const upcoming = data?.upcoming ?? [];
  const stats = [
    { label: "Today's bookings", value: data ? String(today.length) : "–", icon: CalendarDays },
    { label: "Upcoming bookings", value: data ? String(upcoming.length) : "–", icon: CalendarClock },
    { label: "Total deposits received", value: data ? money(data.total, currency) : "–", icon: Wallet },
  ];
  const empty = (text: string) => <p className="py-6 text-sm text-muted-foreground">{isPending ? "Loading…" : text}</p>;

  return (
    <ProviderShell title="Dashboard" subtitle="Here's what's happening with your bookings.">
      {error && <p role="alert" className="mb-4 text-sm text-destructive">We couldn't load your bookings. Please refresh the page.</p>}
      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-2xl border border-border bg-card p-5">
            <Icon className="size-5 text-primary" />
            <p className="mt-3 text-sm text-muted-foreground">{label}</p>
            <p className="font-display text-3xl font-bold">{value}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="font-display text-lg font-bold">Today</h2>
          {today.length ? <ul className="divide-y divide-border">{today.map((b) => <BookingRowItem key={b.id} b={b} tz={tz} currency={currency} />)}</ul> : empty("No bookings today.")}
        </section>
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="font-display text-lg font-bold">Upcoming</h2>
          {upcoming.length ? <ul className="divide-y divide-border">{upcoming.map((b) => <BookingRowItem key={b.id} b={b} tz={tz} currency={currency} showDate />)}</ul> : empty("No upcoming bookings.")}
        </section>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Times shown in {tz.replace(/_/g, " ")}. Only confirmed bookings are listed.</p>
    </ProviderShell>
  );
}
