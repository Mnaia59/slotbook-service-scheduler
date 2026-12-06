import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getBookingBySession } from "@/server/booking.functions";

const POLL_MS = 2_000;
const POLL_LIMIT_MS = 20_000;

export const Route = createFileRoute("/booking/confirmed")({
  // Only the Checkout Session id is read from the URL; everything shown comes from the server.
  validateSearch: (s: Record<string, unknown>) => ({ session_id: typeof s["session_id"] === "string" ? s["session_id"] : "" }),
  ssr: false,
  head: () => ({
    meta: [
      { title: "Your booking — SlotBook" },
      { name: "description", content: "The status of your booking and deposit." },
      { property: "og:title", content: "Your booking — SlotBook" },
      { property: "og:description", content: "The status of your booking and deposit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Confirmed,
});

function Confirmed() {
  const { session_id } = Route.useSearch();
  const [startedAt] = useState(() => Date.now());
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => { const t = setTimeout(() => setTimedOut(true), POLL_LIMIT_MS); return () => clearTimeout(t); }, []);

  const { data, isError } = useQuery({
    queryKey: ["booking-by-session", session_id],
    enabled: !!session_id,
    queryFn: () => getBookingBySession({ data: { sessionId: session_id } }),
    // Webhooks can take a few seconds: poll while pending, for up to 20 seconds.
    refetchInterval: (q) => (q.state.data?.found && q.state.data.status === "pending" && Date.now() - startedAt < POLL_LIMIT_MS ? POLL_MS : false),
    retry: 1,
  });

  let icon = <Loader2 className="mx-auto size-14 animate-spin text-primary" />;
  let title = "Payment received, confirming…";
  let text = "This usually takes a few seconds. Please keep this page open.";
  if (!session_id || isError || (data && !data.found)) {
    icon = <AlertCircle className="mx-auto size-14 text-destructive" />;
    title = "We couldn't find this booking";
    text = isError ? "Something went wrong checking your booking. Please refresh this page." : "Check the link, or contact the business you booked with.";
  } else if (data?.found && data.status === "confirmed") {
    icon = <CheckCircle2 className="mx-auto size-14 text-primary" />;
    title = "Booking confirmed";
    text = "Your deposit is paid and your time is booked.";
  } else if (data?.found && (data.status === "expired" || data.status === "cancelled")) {
    icon = <AlertCircle className="mx-auto size-14 text-destructive" />;
    title = "We couldn't confirm this booking";
    text = "Your time slot is no longer reserved. If you were charged, the business will refund your deposit. Please contact them.";
  } else if (data?.found && timedOut) {
    icon = <AlertCircle className="mx-auto size-14 text-muted-foreground" />;
    title = "Still confirming your payment";
    text = "Your payment is being processed. Refresh this page in a minute to see the final status.";
  }

  return (
    <div className="grid min-h-screen place-items-center bg-muted px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-soft">
        {icon}
        <h1 className="mt-4 font-display text-3xl font-bold">{title}</h1>
        <p role="status" className="mt-2 text-muted-foreground">{text}</p>
        {data?.found && (
          <dl className="mt-6 space-y-2 rounded-xl bg-muted p-4 text-left text-sm">
            <div className="flex justify-between gap-4"><dt className="text-muted-foreground">With</dt><dd className="text-right font-medium">{data.businessName}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Service</dt><dd className="text-right font-medium">{data.serviceName}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted-foreground">When</dt><dd className="text-right font-medium">{data.date} at {data.time}</dd></div>
          </dl>
        )}
        <Button className="mt-6 w-full" variant="outline" asChild><Link to="/">Go to SlotBook</Link></Button>
      </div>
    </div>
  );
}
