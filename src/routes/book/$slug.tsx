import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Clock, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/slotbook/Logo";
import { business, services, weeklyHours, daysOff, sampleBookings, toISODate, money } from "@/lib/sample-data";
import { freeSlots, dayKeyOf } from "@/lib/slots";

export const Route = createFileRoute("/book/$slug")({
  loader: ({ params }) => { if (params.slug !== business.slug) throw notFound(); return { name: business.name }; },
  head: ({ loaderData }) => ({
    meta: loaderData ? [
      { title: `Book with ${loaderData.name} — SlotBook` },
      { name: "description", content: `Pick a service and time with ${loaderData.name} and pay a deposit to confirm.` },
      { property: "og:title", content: `Book with ${loaderData.name}` },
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

function BookPage() {
  const navigate = useNavigate();
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; }), []);
  const bookings = useMemo(() => sampleBookings(new Date()).map((b) => ({ ...b, durationMin: services.find((s) => s.id === b.serviceId)?.durationMin ?? 60 })), []);
  const [serviceId, setServiceId] = useState<string>("");
  const [date, setDate] = useState<string>("");
  const [time, setTime] = useState<string>("");
  const service = services.find((s) => s.id === serviceId);
  const selDay = days.find((d) => toISODate(d) === date);
  const slots = service && selDay ? freeSlots({ date, dayKey: dayKeyOf(selDay), hours: weeklyHours, daysOff, durationMin: service.durationMin, bookings }) : [];

  return (
    <div className="min-h-screen bg-muted">
      <header className="border-b border-border bg-card"><div className="mx-auto max-w-3xl px-4 py-4"><Logo /></div></header>
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
        <div><p className="text-sm text-muted-foreground">Book an appointment with</p><h1 className="font-display text-3xl font-bold">{business.name}</h1></div>
        <Step n={1} title="Choose a service">
          <div className="grid gap-3 sm:grid-cols-2">
            {services.map((s) => (
              <button key={s.id} type="button" onClick={() => { setServiceId(s.id); setTime(""); }} aria-pressed={serviceId === s.id}
                className={`rounded-xl border p-4 text-left transition-colors ${serviceId === s.id ? "border-primary bg-secondary" : "border-border hover:border-primary"}`}>
                <p className="font-semibold">{s.name}</p>
                <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground"><Clock className="size-3.5" />{s.durationMin} min · {money(s.price)}</p>
              </button>
            ))}
          </div>
        </Step>
        <Step n={2} title="Pick a date">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {days.map((d) => {
              const iso = toISODate(d); const closed = !weeklyHours[dayKeyOf(d)].open || daysOff.includes(iso);
              return (
                <button key={iso} type="button" disabled={closed} onClick={() => { setDate(iso); setTime(""); }} aria-pressed={date === iso}
                  className={`w-16 shrink-0 rounded-xl border py-2 text-center transition-colors disabled:opacity-40 ${date === iso ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary"}`}>
                  <span className="block text-xs">{d.toLocaleDateString("en-GB", { weekday: "short" })}</span>
                  <span className="block font-display text-lg font-bold">{d.getDate()}</span>
                  <span className="block text-xs">{d.toLocaleDateString("en-GB", { month: "short" })}</span>
                </button>
              );
            })}
          </div>
        </Step>
        <Step n={3} title="Pick a time">
          {!service || !date ? <p className="text-sm text-muted-foreground">Choose a service and a date first.</p>
            : slots.length ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {slots.map((t) => (
                  <button key={t} type="button" onClick={() => setTime(t)} aria-pressed={time === t}
                    className={`rounded-lg border py-2 text-sm font-medium ${time === t ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary"}`}>{t}</button>
                ))}
              </div>
            ) : <p className="text-sm text-muted-foreground">No free times on this day. Try another date.</p>}
        </Step>
        <Step n={4} title="Your details">
          <form id="book" className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => {
            e.preventDefault();
            if (!service || !date || !time) return;
            const name = String(new FormData(e.currentTarget).get("name") ?? "");
            // UI only: a real payment provider will redirect here later.
            void navigate({ to: "/booking/confirmed", search: { service: service.name, date, time, name, deposit: String(service.deposit) } });
          }}>
            <div className="space-y-2 sm:col-span-2"><Label htmlFor="name">Full name</Label><Input id="name" name="name" required /></div>
            <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" required /></div>
            <div className="space-y-2"><Label htmlFor="phone">Phone</Label><Input id="phone" name="phone" type="tel" required /></div>
          </form>
        </Step>
        <div className="sticky bottom-4 rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
            <div className="min-w-0">
              <p className="truncate text-sm text-muted-foreground">{service ? `${service.name}${date && time ? ` · ${new Date(date + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })} at ${time}` : ""}` : "No service selected"}</p>
              <p className="font-display text-2xl font-bold">Deposit {money(service?.deposit ?? 0)}</p>
              {service && <p className="text-xs text-muted-foreground">Remaining {money(service.price - service.deposit)} paid at your appointment</p>}
            </div>
            <Button type="submit" form="book" size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90" disabled={!service || !date || !time}><Lock />Pay deposit</Button>
          </div>
          <p className="mt-3 text-center text-xs text-muted-foreground">Changed your mind at checkout? <Link to="/booking/cancelled" search={{ slug: business.slug }} className="underline">See the cancelled page</Link></p>
        </div>
      </main>
    </div>
  );
}
