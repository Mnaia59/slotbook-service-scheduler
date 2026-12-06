import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { releasePendingBooking } from "@/server/booking.functions";

const str = (v: unknown) => (typeof v === "string" ? v : "");

export const Route = createFileRoute("/booking/cancelled")({
  validateSearch: (s: Record<string, unknown>) => ({ booking: str(s["booking"]), slug: str(s["slug"]) }),
  ssr: false,
  head: () => ({
    meta: [
      { title: "Payment cancelled — SlotBook" },
      { name: "description", content: "Your deposit wasn't taken and no booking was made." },
      { property: "og:title", content: "Payment cancelled — SlotBook" },
      { property: "og:description", content: "Your deposit wasn't taken and no booking was made." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Cancelled,
});

function Cancelled() {
  const { booking, slug } = Route.useSearch();
  // Release the held slot straight away instead of waiting for the 30-minute hold to run out.
  const { data } = useQuery({
    queryKey: ["release-booking", booking, slug],
    enabled: !!booking && !!slug,
    queryFn: () => releasePendingBooking({ data: { bookingId: booking, slug } }),
    staleTime: Infinity,
    retry: 1,
  });
  const paid = data?.state === "paid";

  return (
    <div className="grid min-h-screen place-items-center bg-muted px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-soft">
        <XCircle className="mx-auto size-14 text-destructive" />
        <h1 className="mt-4 font-display text-3xl font-bold">{paid ? "Your payment is still going through" : "Payment cancelled"}</h1>
        <p className="mt-2 text-muted-foreground">
          {paid
            ? "It looks like your payment completed after all. If your booking is confirmed you'll see it with the business; otherwise they will refund you."
            : "No money was taken and your time slot wasn't reserved. You can try again whenever you're ready."}
        </p>
        <Button className="mt-6 w-full" size="lg" asChild>{slug ? <Link to="/book/$slug" params={{ slug }}>Try again</Link> : <Link to="/">Go to SlotBook</Link>}</Button>
      </div>
    </div>
  );
}
