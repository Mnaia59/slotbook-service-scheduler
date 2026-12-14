import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/slotbook/Logo";
import { SiteFooter } from "@/components/slotbook/SiteFooter";
import { supabase } from "@/integrations/supabase/client";
import { money, SLUG_RE } from "@/lib/format";
import { addDays, dateInZone, freeSlots, isOpenOn, type DayHours } from "@/lib/slots";
import { createDepositCheckout } from "@/lib/booking.functions";
import { validateBookSearch } from "@/lib/bookSearch";

const DAYS_AHEAD = 14;

async function loadBusiness(slug: string) {
  if (!SLUG_RE.test(slug) || slug.length > 60) throw notFound();
  const { data: business, error } = await supabase.from("businesses")
    .select("id, name, slug, time_zone, currency").eq("slug", slug).maybeSingle();
  if (error) throw new Error("Could not load booking page");
  if (!business) throw notFound();
  const [services, hours, off] = await Promise.all([
    supabase.from("services").select("id, name, duration_min, price_cents, deposit_cents")
      .eq("business_id", business.id).eq("active", true).order("created_at"),
    supabase.from("weekly_hours").select("day, is_open, start_time, end_time").eq("business_id", business.id),
    supabase.from("days_off").select("day").eq("business_id", business.id),
  ]);
  if (services.error || hours.error || off.error) throw new Error("Could not load booking page");
  return {
    business,
    services: services.data,
    hours: hours.data.map((h): DayHours => ({ day: h.day, isOpen: h.is_open, start: h.start_time.slice(0, 5), end: h.end_time.slice(0, 5) })),
    daysOff: off.data.map((d) => d.day),
  };
}

export const Route = createFileRoute("/book/$slug")({
  validateSearch: validateBookSearch,
  loader: ({ params }) => loadBusiness(params.slug),
  head: ({ loaderData }) => ({
    meta: loaderData ? [
      { title: `Book with ${loaderData.business.name} — SlotBook` },
      { name: "description", content: `Pick a service and time with ${loaderData.business.name} and pay a deposit to confirm.` },
      { property: "og:title", content: `Book with ${loaderData.business.name}` },
      { property: "og:description", content: "Pick a service and a free time, then pay a deposit to confirm." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ] : [{ title: "Booking page not found — SlotBook" }, { name: "robots", content: "noindex" }],
  }),
  component: BookPage,
  notFoundComponent: () => (
    <div className="grid min-h-screen place-items-center px-4 text-center">
      <div><h1 className="font-display text-2xl font-bold">Booking page not found</h1><p className="mt-2 text-muted-foreground">Check the link you were given.</p>
        <Button className="mt-6" asChild><Link to="/">Go to SlotBook</Link></Button></div>
    </div>
  ),
  errorComponent: () => <p className="p-10 text-center">Something went wrong loading this page.</p>,
});

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="flex items-center gap-3 font-display text-lg font-bold"><span className="grid size-7 place-items-center rounded-full bg-primary text-sm text-primary-foreground">{n}</span>{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

const dayLabel = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });

function BookPage() {
  const { business, services, hours, daysOff } = Route.useLoaderData();
  const tz = business.time_zone;
  const currency = business.currency;
  // Calendar days in the BUSINESS time zone, starting today there.
  const days = useMemo(() => { const t = dateInZone(new Date(), tz); return Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(t, i)); }, [tz]);

  const { data: busy = [], isPending: busyLoading, isError: busyError, refetch: refetchBusy } = useQuery({
    queryKey: ["busy", business.slug],
    queryFn: async () => {
      const from = new Date(Date.now() - 864e5);
      const to = new Date(Date.now() + (DAYS_AHEAD + 2) * 864e5);
      const { data, error } = await supabase.rpc("get_busy_ranges", { p_slug: business.slug, p_from: from.toISOString(), p_to: to.toISOString() });
      if (error) throw error;
      return (data ?? []).map((r) => ({ start: new Date(r.starts_at), end: new Date(r.ends_at) }));
    },
    refetchInterval: 60_000,
  });

  const pre = Route.useSearch();
  const preService = services.some((s) => s.id === pre.service) ? pre.service! : "";
  const preDate = preService && pre.date && days.includes(pre.date) && isOpenOn(pre.date, hours, daysOff) ? pre.date : "";
  const [serviceId, setServiceId] = useState<string>(preService);
  const [date, setDate] = useState<string>(preDate);
  const [time, setTime] = useState<string>(preDate && pre.time ? pre.time : "");
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
  const service = services.find((s) => s.id === serviceId);
  const slots = service && date && !busyLoading && !busyError
    ? freeSlots({ date, timeZone: tz, hours, daysOff, durationMin: service.duration_min, busy, now: new Date() })
    : [];
  const selected = service ? slots.find((s) => s.time === time) : undefined;

  const pay = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!service || !selected || paying) return;
    const f = new FormData(e.currentTarget);
    setPaying(true); setPayError("");
    try {
      // Only identifiers and contact details are sent: the server reloads price, deposit and duration.
      const res = await createDepositCheckout({ data: {
        slug: business.slug, serviceId: service.id, startsAt: selected.start.toISOString(),
        name: String(f.get("name") ?? ""), email: String(f.get("email") ?? ""), phone: String(f.get("phone") ?? ""),
      } });
      if (res.ok) { window.location.assign(res.url); return; }
      setPayError(res.error);
      setTime("");
      void refetchBusy();
    } catch {
      setPayError("We couldn't start the payment. Please try again in a moment.");
    }
    setPaying(false);
  };

  return (
    <div className="min-h-screen bg-muted">
      <header className="border-b border-border bg-card"><div className="mx-auto max-w-3xl px-4 py-4"><Logo /></div></header>
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
        <div><p className="text-sm text-muted-foreground">Book an appointment with</p><h1 className="font-display text-3xl font-bold">{business.name}</h1></div>
        <Step n={1} title="Choose a service">
          {services.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {services.map((s) => (
                <button key={s.id} type="button" onClick={() => { setServiceId(s.id); setTime(""); }} aria-pressed={serviceId === s.id}
                  className={`rounded-xl border p-4 text-left transition-colors ${serviceId === s.id ? "border-primary bg-secondary" : "border-border hover:border-primary"}`}>
                  <p className="font-semibold">{s.name}</p>
                  <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground"><Clock className="size-3.5" />{s.duration_min} min · {money(s.price_cents, currency)}</p>
                </button>
              ))}
            </div>
          ) : <p className="text-sm text-muted-foreground">This business hasn't added any services yet.</p>}
        </Step>
        <Step n={2} title="Pick a date">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {days.map((iso) => {
              const closed = !isOpenOn(iso, hours, daysOff);
              return (
                <button key={iso} type="button" disabled={closed} onClick={() => { setDate(iso); setTime(""); }} aria-pressed={date === iso}
                  className={`w-16 shrink-0 rounded-xl border py-2 text-center transition-colors disabled:opacity-40 ${date === iso ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary"}`}>
                  <span className="block text-xs">{dayLabel(iso, { weekday: "short" })}</span>
                  <span className="block font-display text-lg font-bold">{Number(iso.slice(8, 10))}</span>
                  <span className="block text-xs">{dayLabel(iso, { month: "short" })}</span>
                </button>
              );
            })}
          </div>
        </Step>
        <Step n={3} title="Pick a time">
          {!service || !date ? <p className="text-sm text-muted-foreground">Choose a service and a date first.</p>
            : busyLoading ? <p className="text-sm text-muted-foreground">Loading free times…</p>
            : busyError ? <p className="text-sm text-destructive">We couldn't load free times. Please refresh the page.</p>
            : slots.length ? (
              <>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {slots.map((s) => (
                    <button key={s.time} type="button" onClick={() => setTime(s.time)} aria-pressed={time === s.time}
                      className={`rounded-lg border py-2 text-sm font-medium ${time === s.time ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary"}`}>{s.time}</button>
                  ))}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">Times are in {tz.replace(/_/g, " ")}.</p>
              </>
            ) : <p className="text-sm text-muted-foreground">No free times on this day. Try another date.</p>}
        </Step>
        <Step n={4} title="Your details">
          <form id="book" className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => void pay(e)}>
            <div className="space-y-2 sm:col-span-2"><Label htmlFor="name">Full name</Label><Input id="name" name="name" maxLength={100} required /></div>
            <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" maxLength={254} required /></div>
            <div className="space-y-2"><Label htmlFor="phone">Phone</Label><Input id="phone" name="phone" type="tel" maxLength={32} required /></div>
          </form>
        </Step>
        <div className="sticky bottom-4 rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
            <div className="min-w-0">
              <p className="truncate text-sm text-muted-foreground">{service ? `${service.name}${date && time ? ` · ${dayLabel(date, { day: "numeric", month: "short" })} at ${time}` : ""}` : "No service selected"}</p>
              <p className="font-display text-2xl font-bold">Deposit {money(service?.deposit_cents ?? 0, currency)}</p>
              {service && <p className="text-xs text-muted-foreground">Remaining {money(service.price_cents - service.deposit_cents, currency)} paid at your appointment</p>}
            </div>
            <Button type="submit" form="book" size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90" disabled={!selected || paying}>
              {paying ? <Loader2 className="animate-spin" /> : <Lock />}{paying ? "Opening payment…" : "Pay deposit"}
            </Button>
          </div>
          {payError && <p role="alert" className="mt-3 text-sm text-destructive">{payError}</p>}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
