import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/slotbook/AuthCard";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Log in — SlotBook" },
      { name: "description", content: "Log in to manage your bookings." },
      { property: "og:title", content: "Log in — SlotBook" },
      { property: "og:description", content: "Log in to manage your bookings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const navigate = useNavigate();
  return (
    <AuthCard title="Welcome back" subtitle="Log in to manage your bookings." footer={<>New to SlotBook? <Link to="/signup" className="font-medium text-primary hover:underline">Create an account</Link></>}>
      {/* UI only: no real sign-in yet, goes straight to the demo dashboard. */}
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void navigate({ to: "/dashboard" }); }}>
        <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" required placeholder="you@example.com" /></div>
        <div className="space-y-2"><Label htmlFor="password">Password</Label><Input id="password" type="password" required minLength={8} /></div>
        <Button type="submit" className="w-full" size="lg">Log in</Button>
      </form>
    </AuthCard>
  );
}
