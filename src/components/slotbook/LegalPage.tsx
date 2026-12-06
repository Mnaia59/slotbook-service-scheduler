import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { Logo } from "./Logo";
import { SiteFooter } from "./SiteFooter";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card"><div className="mx-auto max-w-3xl px-4 py-4"><Logo /></div></header>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div role="note" className="mb-8 flex gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          <TriangleAlert className="size-5 shrink-0 text-destructive" />
          <p><strong>Template — have it reviewed.</strong> This is a starting draft, not legal advice. Replace the
            placeholders in [brackets] and have it checked by a qualified lawyer before you rely on it.</p>
        </div>
        <h1 className="font-display text-4xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated: {updated}</p>
        <div className="mt-8 space-y-6 leading-relaxed [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
