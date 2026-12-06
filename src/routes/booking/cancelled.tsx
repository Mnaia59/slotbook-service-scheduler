import { createFileRoute, Link } from "@tanstack/react-router";
import { XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { business } from "@/lib/sample-data";

export const Route = createFileRoute("/booking/cancelled")({
  validateSearch: (s: Record<string, unknown>) => ({ slug: typeof s["slug"] === "string" ? s["slug"] : business.slug }),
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
  const { slug } = Route.useSearch();
  return (
    <div className="grid min-h-screen place-items-center bg-muted px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-soft">
        <XCircle className="mx-auto size-14 text-destructive" />
        <h1 className="mt-4 font-display text-3xl font-bold">Payment cancelled</h1>
        <p className="mt-2 text-muted-foreground">No money was taken and your time slot wasn't reserved. You can try again whenever you're ready.</p>
        <Button className="mt-6 w-full" size="lg" asChild><Link to="/book/$slug" params={{ slug }}>Try again</Link></Button>
      </div>
    </div>
  );
}
