import { requireAuth } from "@/lib/auth";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ProviderShell } from "@/components/slotbook/ProviderShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import type { ServiceRow } from "@/integrations/supabase/database";
import { friendlyError, useMyBusiness } from "@/lib/queries";
import { currencySymbol, fromCents, money, toCents } from "@/lib/format";

export const Route = createFileRoute("/services")({
  // Private page: render in the browser, where the session lives, and send logged-out users to /login.
  ssr: false,
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Services — SlotBook" },
      { name: "description", content: "Manage your services, prices and deposits." },
      { property: "og:title", content: "Services — SlotBook" },
      { property: "og:description", content: "Manage your services, prices and deposits." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ServicesPage,
});

const empty = { name: "", durationMin: "60", price: "", deposit: "", active: true };

function ServicesPage() {
  const queryClient = useQueryClient();
  const { data: business } = useMyBusiness();
  const currency = business?.currency ?? "gbp";
  const key = ["services", business?.id];
  const { data: list = [], isPending } = useQuery({
    queryKey: key,
    enabled: !!business,
    queryFn: async () => {
      const { data, error } = await supabase.from("services").select("*").eq("business_id", business!.id).order("created_at");
      if (error) throw error;
      return data;
    },
  });

  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");

  const save = useMutation({
    mutationFn: async (svc: { name: string; duration_min: number; price_cents: number; deposit_cents: number; active: boolean }) => {
      const res = editId
        ? await supabase.from("services").update(svc).eq("id", editId).eq("business_id", business!.id)
        : await supabase.from("services").insert({ ...svc, business_id: business!.id });
      if (res.error) throw res.error;
    },
    onSuccess: () => { toast.success(editId ? "Service updated" : "Service added"); setOpen(false); void queryClient.invalidateQueries({ queryKey: key }); },
    onError: (e) => setError(friendlyError(e, "We couldn't save this service. Please try again.")),
  });

  const [toDelete, setToDelete] = useState<ServiceRow | null>(null);
  const remove = useMutation({
    mutationFn: async (s: ServiceRow) => {
      const { error: err } = await supabase.from("services").delete().eq("id", s.id).eq("business_id", business!.id);
      if (!err) return "deleted" as const;
      // Services with bookings can't be deleted (bookings keep their history): hide them instead.
      if (err.code === "23503") {
        const { error: hideErr } = await supabase.from("services").update({ active: false }).eq("id", s.id).eq("business_id", business!.id);
        if (hideErr) throw hideErr;
        return "hidden" as const;
      }
      throw err;
    },
    onSuccess: (r) => { toast.success(r === "deleted" ? "Service deleted" : "This service has bookings, so it was hidden from your booking page instead"); void queryClient.invalidateQueries({ queryKey: key }); },
    onError: (e) => toast.error(friendlyError(e, "We couldn't delete this service. Please try again.")),
    onSettled: () => setToDelete(null),
  });

  const startAdd = () => { setEditId(null); setForm(empty); setError(""); setOpen(true); };
  const startEdit = (s: ServiceRow) => {
    setEditId(s.id);
    setForm({ name: s.name, durationMin: String(s.duration_min), price: fromCents(s.price_cents, currency), deposit: fromCents(s.deposit_cents, currency), active: s.active });
    setError(""); setOpen(true);
  };
  const submit = () => {
    const name = form.name.trim();
    const duration = Number(form.durationMin);
    const price = toCents(form.price, currency);
    const deposit = toCents(form.deposit || "0", currency);
    if (!name) return setError("Please enter a name.");
    if (name.length > 100) return setError("Use at most 100 characters for the name.");
    if (!Number.isInteger(duration) || duration <= 0 || duration > 480) return setError("Duration must be between 1 and 480 minutes.");
    if (Number.isNaN(price) || Number.isNaN(deposit)) return setError("Enter prices like 25 or 25.50.");
    if (price > 10_000_000) return setError("That price is too high.");
    if (deposit > price) return setError("Deposit can't be more than the full price.");
    setError("");
    save.mutate({ name, duration_min: duration, price_cents: price, deposit_cents: deposit, active: form.active });
  };
  const set = (k: "name" | "durationMin" | "price" | "deposit") => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const sym = currencySymbol(currency);

  return (
    <ProviderShell title="Services" subtitle="What clients can book with you." action={<Button onClick={startAdd} disabled={!business}><Plus />Add service</Button>}>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <ul className="divide-y divide-border">
          {list.map((s) => (
            <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 p-4 sm:p-5">
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-bold">{s.name}{!s.active && <span className="ml-2 rounded-full bg-muted px-2 py-0.5 align-middle font-sans text-xs font-medium text-muted-foreground">Hidden</span>}</p>
                <p className="text-sm text-muted-foreground">{s.duration_min} min · {money(s.price_cents, currency)} · deposit {money(s.deposit_cents, currency)}</p>
              </div>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" aria-label={"Edit " + s.name} onClick={() => startEdit(s)}><Pencil /></Button>
                <Button variant="ghost" size="icon" aria-label={"Delete " + s.name} disabled={remove.isPending}
                  onClick={() => setToDelete(s)}><Trash2 /></Button>
              </div>
            </li>
          ))}
          {!list.length && <li className="p-8 text-center text-muted-foreground">{isPending ? "Loading…" : "No services yet. Add your first one."}</li>}
        </ul>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editId ? "Edit service" : "Add service"}</DialogTitle></DialogHeader>
          <div className="grid gap-4">
            <div className="space-y-2"><Label htmlFor="name">Name</Label><Input id="name" value={form.name} onChange={set("name")} maxLength={100} placeholder="Haircut" /></div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2"><Label htmlFor="dur">Duration (min)</Label><Input id="dur" type="number" min={5} max={480} step={5} value={form.durationMin} onChange={set("durationMin")} /></div>
              <div className="space-y-2"><Label htmlFor="price">Full price ({sym})</Label><Input id="price" type="number" min={0} step="0.01" value={form.price} onChange={set("price")} /></div>
              <div className="space-y-2"><Label htmlFor="dep">Deposit ({sym})</Label><Input id="dep" type="number" min={0} step="0.01" value={form.deposit} onChange={set("deposit")} /></div>
            </div>
            <label className="flex items-center gap-3 text-sm font-medium">
              <Switch checked={form.active} onCheckedChange={(v) => setForm((f) => ({ ...f, active: v }))} />Show on my booking page
            </label>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={submit} disabled={save.isPending}>Save service</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => { if (!o && !remove.isPending) setToDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this service?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete && <>"{toDelete.name}" will be removed from your booking page. </>}
              If it already has bookings it is hidden instead, so those bookings keep their details.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Keep service</AlertDialogCancel>
            <AlertDialogAction disabled={remove.isPending} className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => { e.preventDefault(); if (toDelete) remove.mutate(toDelete); }}>
              {remove.isPending ? "Deleting…" : "Delete service"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ProviderShell>
  );
}
