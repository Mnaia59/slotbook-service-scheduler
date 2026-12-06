import { requireAuth } from "@/lib/auth";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ProviderShell } from "@/components/slotbook/ProviderShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { services as initial, money, type Service } from "@/lib/sample-data";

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

const empty = { name: "", durationMin: "60", price: "", deposit: "" };

function ServicesPage() {
  const [list, setList] = useState<Service[]>(initial);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");

  const startAdd = () => { setEditId(null); setForm(empty); setError(""); setOpen(true); };
  const startEdit = (s: Service) => { setEditId(s.id); setForm({ name: s.name, durationMin: String(s.durationMin), price: String(s.price), deposit: String(s.deposit) }); setError(""); setOpen(true); };
  const save = () => {
    const svc = { name: form.name.trim(), durationMin: Number(form.durationMin), price: Number(form.price), deposit: Number(form.deposit) };
    if (!svc.name) return setError("Please enter a name.");
    if (!(svc.durationMin > 0)) return setError("Duration must be more than 0 minutes.");
    if (!(svc.price >= 0) || !(svc.deposit >= 0)) return setError("Prices can't be negative.");
    if (svc.deposit > svc.price) return setError("Deposit can't be more than the full price.");
    setList((l) => editId ? l.map((s) => s.id === editId ? { ...s, ...svc } : s) : [...l, { id: "s" + (l.length + 1) + Date.now(), ...svc }]);
    toast.success(editId ? "Service updated" : "Service added");
    setOpen(false);
  };
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <ProviderShell title="Services" subtitle="What clients can book with you." action={<Button onClick={startAdd}><Plus />Add service</Button>}>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <ul className="divide-y divide-border">
          {list.map((s) => (
            <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 p-4 sm:p-5">
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-bold">{s.name}</p>
                <p className="text-sm text-muted-foreground">{s.durationMin} min · {money(s.price)} · deposit {money(s.deposit)}</p>
              </div>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" aria-label={"Edit " + s.name} onClick={() => startEdit(s)}><Pencil /></Button>
                <Button variant="ghost" size="icon" aria-label={"Delete " + s.name} onClick={() => setList((l) => l.filter((x) => x.id !== s.id))}><Trash2 /></Button>
              </div>
            </li>
          ))}
          {!list.length && <li className="p-8 text-center text-muted-foreground">No services yet. Add your first one.</li>}
        </ul>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editId ? "Edit service" : "Add service"}</DialogTitle></DialogHeader>
          <div className="grid gap-4">
            <div className="space-y-2"><Label htmlFor="name">Name</Label><Input id="name" value={form.name} onChange={set("name")} placeholder="Haircut" /></div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2"><Label htmlFor="dur">Duration (min)</Label><Input id="dur" type="number" min={5} step={5} value={form.durationMin} onChange={set("durationMin")} /></div>
              <div className="space-y-2"><Label htmlFor="price">Full price (£)</Label><Input id="price" type="number" min={0} step="0.01" value={form.price} onChange={set("price")} /></div>
              <div className="space-y-2"><Label htmlFor="dep">Deposit (£)</Label><Input id="dep" type="number" min={0} step="0.01" value={form.deposit} onChange={set("deposit")} /></div>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={save}>Save service</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </ProviderShell>
  );
}
