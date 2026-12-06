import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { money } from "@/lib/format";

const str = (v: unknown) => (typeof v === "string" ? v : "");

export const Route = createFileRoute("/booking/confirmed")({
  validateSearch: (s: Record<string, unknown>) => ({
    service: str(s["service"]), date: str(s["date"]), time: str(s["time"]), name: str(s["name"]), deposit: str(s["deposit"]),
    business: str(s["business"]), slug: str(s["slug"]), currency: str(s["currency"]) || "gbp",
  }),
  head: () => ({
    meta: [
      { title: "Booking confirmed — SlotBook" },
      { name: "description", content: "Your deposit is paid and your booking is confirmed." },
      { property: "og:title", content: "Booking confirmed — SlotBook" },
      { property: "og:description", content: "Your deposit is paid and your booking is confirmed." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Confirmed,
});

function Confirmed() {
  const s = Route.useSearch();
  const when = s.date ? new Date(s.date + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : "";
  return (
    <div className="grid min-h-screen place-items-center bg-muted px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-soft">
        <CheckCircle2 className="mx-auto size-14 text-primary" />
        <h1 className="mt-4 font-display text-3xl font-bold">Booking confirmed</h1>
        <p className="mt-2 text-muted-foreground">{s.name ? `Thanks, ${s.name}! ` : ""}A confirmation email is on its way.</p>
        <dl className="mt-6 space-y-2 rounded-xl bg-muted p-4 text-left text-sm">
          {s.business && <div className="flex justify-between gap-4"><dt className="text-muted-foreground">With</dt><dd className="font-medium">{s.business}</dd></div>}
          {s.service && <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Service</dt><dd className="font-medium">{s.service}</dd></div>}
          {when && <div className="flex justify-between gap-4"><dt className="text-muted-foreground">When</dt><dd className="font-medium">{when} at {s.time}</dd></div>}
          {s.deposit && <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Deposit paid</dt><dd className="font-medium">{money(Number(s.deposit), s.currency)}</dd></div>}
        </dl>
        {s.slug && <Button className="mt-6 w-full" variant="outline" asChild><Link to="/book/$slug" params={{ slug: s.slug }}>Book another appointment</Link></Button>}
      </div>
    </div>
  );
}
