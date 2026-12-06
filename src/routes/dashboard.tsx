import { requireAuth } from "@/lib/auth";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { CalendarDays, CalendarClock, Wallet } from "lucide-react";
import { ProviderShell } from "@/components/slotbook/ProviderShell";
import { sampleBookings, services, toISODate, money, type Booking } from "@/lib/sample-data";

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

function BookingRow({ b, showDate }: { b: Booking; showDate?: boolean }) {
  const s = services.find((x) => x.id === b.serviceId);
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 py-3">
      <span className="rounded-lg bg-secondary px-3 py-2 text-center font-display text-sm font-bold text-secondary-foreground">
        {showDate ? new Date(b.date + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + " · " : ""}{b.time}
      </span>
      <div className="min-w-0"><p className="truncate font-medium">{b.customer}</p><p className="truncate text-sm text-muted-foreground">{s?.name} · {s?.durationMin} min</p></div>
      <span className="text-sm font-medium text-primary">{money(b.depositPaid)}</span>
    </li>
  );
}

function Dashboard() {
  const { today, upcoming, total } = useMemo(() => {
    const now = new Date(); const t = toISODate(now); const all = sampleBookings(now);
    return { today: all.filter((b) => b.date === t), upcoming: all.filter((b) => b.date > t), total: all.reduce((a, b) => a + b.depositPaid, 0) };
  }, []);
  const stats = [
    { label: "Today's bookings", value: String(today.length), icon: CalendarDays },
    { label: "Upcoming bookings", value: String(upcoming.length), icon: CalendarClock },
    { label: "Total deposits received", value: money(total), icon: Wallet },
  ];
  return (
    <ProviderShell title="Dashboard" subtitle="Here's what's happening with your bookings.">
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
          {today.length ? <ul className="divide-y divide-border">{today.map((b) => <BookingRow key={b.id} b={b} />)}</ul> : <p className="py-6 text-sm text-muted-foreground">No bookings today.</p>}
        </section>
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="font-display text-lg font-bold">Upcoming</h2>
          <ul className="divide-y divide-border">{upcoming.map((b) => <BookingRow key={b.id} b={b} showDate />)}</ul>
        </section>
      </div>
    </ProviderShell>
  );
}
