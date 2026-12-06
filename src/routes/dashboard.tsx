import { requireAuth } from "@/lib/auth";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, CalendarClock, Wallet, X } from "lucide-react";
import { toast } from "sonner";
import { ProviderShell } from "@/components/slotbook/ProviderShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import type { BookingRow, BookingStatus } from "@/integrations/supabase/database";
import { friendlyError, useMyBusiness } from "@/lib/queries";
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

type Row = Pick<BookingRow, "id" | "customer_name" | "starts_at" | "ends_at" | "deposit_cents" | "status"> & {
  services: { name: string; duration_min: number } | null;
};

const badge: Record<BookingStatus, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  confirmed: { label: "Confirmed", variant: "default" },
  pending: { label: "Awaiting payment", variant: "secondary" },
  cancelled: { label: "Cancelled", variant: "destructive" },
  expired: { label: "Expired", variant: "outline" },
};

function BookingRowItem({ b, tz, currency, showDate, onCancel }: { b: Row; tz: string; currency: string; showDate?: boolean; onCancel: (b: Row) => void }) {
  const start = new Date(b.starts_at);
  const date = start.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: tz });
  const cancelled = b.status === "cancelled";
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 py-3">
      <span className={`rounded-lg bg-secondary px-3 py-2 text-center font-display text-sm font-bold text-secondary-foreground ${cancelled ? "opacity-50" : ""}`}>
        {showDate ? date + " · " : ""}{timeInZone(start, tz)}
      </span>
      <div className="min-w-0">
        <p className={`truncate font-medium ${cancelled ? "line-through opacity-60" : ""}`}>{b.customer_name}</p>
        <p className="truncate text-sm text-muted-foreground">{b.services?.name} · {b.services?.duration_min} min</p>
        <Badge variant={badge[b.status].variant} className="mt-1">{badge[b.status].label}</Badge>
      </div>
      <div className="flex items-center gap-1">
        <span className="text-sm font-medium text-primary">{money(b.deposit_cents, currency)}</span>
        {b.status === "confirmed" && (
          <Button variant="ghost" size="icon" aria-label={`Cancel booking for ${b.customer_name}`} onClick={() => onCancel(b)}><X /></Button>
        )}
      </div>
    </li>
  );
}

function Dashboard() {
  const queryClient = useQueryClient();
  const { data: business } = useMyBusiness();
  const tz = business?.time_zone ?? "Europe/London";
  const currency = business?.currency ?? "gbp";
  const key = ["dashboard", business?.id, tz];
  const [toCancel, setToCancel] = useState<Row | null>(null);

  const { data, isPending, error } = useQuery({
    queryKey: key,
    enabled: !!business,
    queryFn: async () => {
      const today = dateInZone(new Date(), tz);
      const startOfToday = zonedTimeToUtc(today, "00:00", tz) ?? new Date(Date.now() - 864e5);
      const [list, totals] = await Promise.all([
        supabase.from("bookings")
          .select("id, customer_name, starts_at, ends_at, deposit_cents, status, services(name, duration_min)")
          .eq("business_id", business!.id).in("status", ["confirmed", "cancelled"])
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

  const cancel = useMutation({
    mutationFn: async (b: Row) => {
      const { data: rows, error: err } = await supabase.from("bookings").update({ status: "cancelled" })
        .eq("id", b.id).eq("business_id", business!.id).eq("status", "confirmed").select("id");
      if (err) throw err;
      if (!rows.length) throw new Error("not updated");
    },
    onSuccess: () => toast.success("Booking cancelled. Deposits are not refunded automatically."),
    onError: (e) => toast.error(friendlyError(e, "We couldn't cancel this booking. Please refresh and try again.")),
    onSettled: () => { setToCancel(null); void queryClient.invalidateQueries({ queryKey: key }); },
  });

  const today = data?.today ?? [];
  const upcoming = data?.upcoming ?? [];
  const confirmedCount = (l: Row[]) => String(l.filter((b) => b.status === "confirmed").length);
  const stats = [
    { label: "Today's bookings", value: data ? confirmedCount(today) : "–", icon: CalendarDays },
    { label: "Upcoming bookings", value: data ? confirmedCount(upcoming) : "–", icon: CalendarClock },
    { label: "Total deposits received", value: data ? money(data.total, currency) : "–", icon: Wallet },
  ];
  const empty = (text: string) => <p className="py-6 text-sm text-muted-foreground">{isPending ? "Loading…" : text}</p>;
  const row = (b: Row, showDate?: boolean) => <BookingRowItem key={b.id} b={b} tz={tz} currency={currency} onCancel={setToCancel} {...(showDate ? { showDate } : {})} />;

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
          {today.length ? <ul className="divide-y divide-border">{today.map((b) => row(b))}</ul> : empty("No bookings today.")}
        </section>
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="font-display text-lg font-bold">Upcoming</h2>
          {upcoming.length ? <ul className="divide-y divide-border">{upcoming.map((b) => row(b, true))}</ul> : empty("No upcoming bookings.")}
        </section>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Times shown in {tz.replace(/_/g, " ")}. Counts and deposits include confirmed bookings only.</p>

      <AlertDialog open={!!toCancel} onOpenChange={(o) => { if (!o && !cancel.isPending) setToCancel(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
            <AlertDialogDescription>
              {toCancel && <>{toCancel.customer_name} · {toCancel.services?.name} · {new Date(toCancel.starts_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: tz })} at {timeInZone(new Date(toCancel.starts_at), tz)}. </>}
              The time becomes free for new bookings. The deposit is not refunded automatically: refunds are made in the Stripe dashboard.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancel.isPending}>Keep booking</AlertDialogCancel>
            <AlertDialogAction disabled={cancel.isPending} className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => { e.preventDefault(); if (toCancel) cancel.mutate(toCancel); }}>
              {cancel.isPending ? "Cancelling…" : "Cancel booking"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ProviderShell>
  );
}
