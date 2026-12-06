import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarClock, Wallet, Link2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/slotbook/Logo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SlotBook — Bookings and deposits for small businesses" },
      { name: "description", content: "Let clients book a free slot and pay a deposit online. Built for tutors, coaches and salons." },
      { property: "og:title", content: "SlotBook — Bookings and deposits for small businesses" },
      { property: "og:description", content: "Let clients book a free slot and pay a deposit online." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const benefits = [
  { icon: CalendarClock, title: "Only free slots shown", text: "Set your weekly hours and days off. Clients only ever see times you can actually take." },
  { icon: Wallet, title: "Deposits cut no-shows", text: "Ask for a deposit on every service so clients commit before they turn up." },
  { icon: Link2, title: "One link to share", text: "Put your personal booking link in your bio, website or messages. Done." },
];

function Index() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Logo />
        <div className="flex gap-2">
          <Button variant="ghost" asChild><Link to="/login">Log in</Link></Button>
          <Button asChild><Link to="/signup">Get started</Link></Button>
        </div>
      </header>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 md:grid-cols-2 md:py-24">
        <div>
          <span className="inline-block rounded-full bg-secondary px-3 py-1 text-sm font-medium text-secondary-foreground">For tutors, coaches & salons</span>
          <h1 className="mt-5 font-display text-5xl font-extrabold leading-[1.05] tracking-tight md:text-6xl">
            Fill your calendar. <span className="text-primary">Keep the deposit.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted-foreground">
            SlotBook gives your business a simple booking page. Clients pick a service and a time, pay a small deposit, and you get a confirmed booking.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" asChild><Link to="/signup">Get started <ArrowRight /></Link></Button>
            <Button size="lg" variant="outline" asChild><Link to="/book/$slug" params={{ slug: "bright-minds" }}>See a demo page</Link></Button>
          </div>
        </div>
        <div className="rounded-3xl bg-hero p-6 shadow-soft">
          <div className="rounded-2xl bg-card p-5">
            <p className="text-sm text-muted-foreground">Bright Minds Tutoring</p>
            <p className="font-display text-lg font-bold">Math tutoring · 60 min</p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {["09:00", "10:00", "11:30", "13:00", "14:00", "15:30"].map((t, i) => (
                <span key={t} className={`rounded-lg border px-2 py-2 text-center text-sm font-medium ${i === 2 ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{t}</span>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl bg-muted p-3 text-sm">
              <span>Deposit due now</span><span className="font-display text-lg font-bold">£10.00</span>
            </div>
            <div className="mt-3 rounded-xl bg-accent py-3 text-center font-semibold text-accent-foreground">Pay deposit</div>
          </div>
        </div>
      </section>
      <section className="border-t border-border bg-card">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 md:grid-cols-3">
          {benefits.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-border p-6">
              <span className="grid size-11 place-items-center rounded-xl bg-secondary text-primary"><Icon className="size-5" /></span>
              <h2 className="mt-4 font-display text-xl font-bold">{title}</h2>
              <p className="mt-2 text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </section>
      <footer className="py-8 text-center text-sm text-muted-foreground">© SlotBook</footer>
    </div>
  );
}
