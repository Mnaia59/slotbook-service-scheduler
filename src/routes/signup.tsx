import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/slotbook/AuthCard";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Create account — SlotBook" },
      { name: "description", content: "Start taking bookings in minutes." },
      { property: "og:title", content: "Create account — SlotBook" },
      { property: "og:description", content: "Start taking bookings in minutes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const navigate = useNavigate();
  return (
    <AuthCard title="Create your account" subtitle="Start taking bookings in minutes." footer={<>Already have an account? <Link to="/login" className="font-medium text-primary hover:underline">Log in</Link></>}>
      {/* UI only: no real sign-in yet, goes straight to the demo dashboard. */}
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void navigate({ to: "/dashboard" }); }}>
        <div className="space-y-2"><Label htmlFor="business">Business name</Label><Input id="business" required placeholder="Bright Minds Tutoring" /></div>
          <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" required placeholder="you@example.com" /></div>
        <div className="space-y-2"><Label htmlFor="password">Password</Label><Input id="password" type="password" required minLength={8} /></div>
        <Button type="submit" className="w-full" size="lg">Create account</Button>
      </form>
    </AuthCard>
  );
}
