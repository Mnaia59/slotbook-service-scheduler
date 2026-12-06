import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { LayoutDashboard, Scissors, Clock, Settings, ExternalLink } from "lucide-react";
import { Logo } from "./Logo";
import { business } from "@/lib/sample-data";

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/services", label: "Services", icon: Scissors },
  { to: "/availability", label: "Availability", icon: Clock },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export function ProviderShell({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-border bg-card md:min-h-screen md:border-b-0 md:border-r">
        <div className="flex items-center justify-between p-4 md:block md:p-6"><Logo /></div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:px-3">
          {nav.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              activeProps={{ className: "bg-secondary text-secondary-foreground" }}>
              <Icon className="size-4" />{label}
            </Link>
          ))}
          <Link to="/book/$slug" params={{ slug: business.slug }} className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-primary hover:bg-muted md:mt-4">
            <ExternalLink className="size-4" />Public page
          </Link>
        </nav>
      </aside>
      <main className="mx-auto w-full max-w-5xl p-4 md:p-10">
        <div className="mb-8 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
            {subtitle && <p className="mt-1 text-muted-foreground">{subtitle}</p>}
          </div>
          {action}
        </div>
        {children}
      </main>
    </div>
  );
}
