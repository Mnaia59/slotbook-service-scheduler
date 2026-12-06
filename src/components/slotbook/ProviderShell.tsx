import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { LayoutDashboard, Scissors, Clock, Settings, ExternalLink, LogOut } from "lucide-react";
import { Logo } from "./Logo";
import { supabase } from "@/integrations/supabase/client";
import { useMyBusiness } from "@/lib/queries";

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/services", label: "Services", icon: Scissors },
  { to: "/availability", label: "Availability", icon: Clock },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

const navItem = "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium";

export function ProviderShell({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: business, error } = useMyBusiness();

  // Logged out here or in another tab: leave the private pages.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        queryClient.clear();
        void navigate({ to: "/login" });
      }
    });
    return () => data.subscription.unsubscribe();
  }, [navigate, queryClient]);

  const logOut = async () => {
    await supabase.auth.signOut();
    queryClient.clear();
    void navigate({ to: "/login" });
  };

  return (
    <div className="min-h-screen bg-background md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-border bg-card md:min-h-screen md:border-b-0 md:border-r">
        <div className="flex items-center justify-between p-4 md:block md:p-6"><Logo /></div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:px-3">
          {nav.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className={`${navItem} text-muted-foreground transition-colors hover:bg-muted hover:text-foreground`}
              activeProps={{ className: "bg-secondary text-secondary-foreground" }}>
              <Icon className="size-4" />{label}
            </Link>
          ))}
          {business && (
            <Link to="/book/$slug" params={{ slug: business.slug }} className={`${navItem} text-primary hover:bg-muted md:mt-4`}>
              <ExternalLink className="size-4" />Public page
            </Link>
          )}
          <button type="button" onClick={() => void logOut()} className={`${navItem} text-muted-foreground hover:bg-muted hover:text-foreground`}>
            <LogOut className="size-4" />Log out
          </button>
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
        {error ? <p role="alert" className="rounded-2xl border border-border bg-card p-6 text-destructive">We couldn't load your business. Please refresh the page.</p> : children}
      </main>
    </div>
  );
}
