import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyPhones } from "@/hooks/use-company-phone";
import { toast } from "sonner";
import { Phone, Check, Trash2, Pencil, Plus } from "lucide-react";

export const Route = createFileRoute("/admin/settings")({ component: SettingsPage });

function SettingsPage() {
  const { items } = useCompanyPhones();
  const [phone, setPhone] = useState("");
  const [label, setLabel] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  const normalize = (p: string) => p.replace(/\D/g, "").replace(/^0+/, "");

  const add = async () => {
    const clean = normalize(phone);
    if (clean.length < 10) return toast.error("Enter a valid phone number");
    if (editing) {
      const { error } = await supabase.from("company_phones").update({ phone: clean, label: label || null }).eq("id", editing);
      if (error) return toast.error(error.message);
      toast.success("Updated");
    } else {
      const { error } = await supabase.from("company_phones").insert({ phone: clean, label: label || null, is_active: items.length === 0 });
      if (error) return toast.error(error.message);
      toast.success("Added");
    }
    setPhone(""); setLabel(""); setEditing(null);
  };

  const setActive = async (id: string) => {
    // Clear all then set one (partial unique index allows only one true)
    await supabase.from("company_phones").update({ is_active: false }).neq("id", id);
    const { error } = await supabase.from("company_phones").update({ is_active: true }).eq("id", id);
    if (error) toast.error(error.message); else toast.success("Active number updated");
  };

  const del = async (id: string) => {
    if (!confirm("Delete this number?")) return;
    const { error } = await supabase.from("company_phones").delete().eq("id", id);
    if (error) toast.error(error.message); else toast.success("Deleted");
  };

  const startEdit = (p: { id: string; phone: string; label: string | null }) => {
    setEditing(p.id); setPhone(p.phone); setLabel(p.label || "");
  };

  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-bold mb-2">Company Settings</h1>
      <p className="text-sm text-muted-foreground mb-6">Manage the phone numbers used across the website (WhatsApp, Call, Contact, booking confirmations).</p>

      <div className="rounded-2xl border border-border bg-card p-5 mb-6">
        <div className="font-semibold mb-3 flex items-center gap-2"><Plus className="w-4 h-4" /> {editing ? "Edit number" : "Add a phone number"}</div>
        <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-3">
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="918748984215" className="bg-input rounded-lg px-3 py-2 text-sm" />
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label (e.g. Primary, Support)" className="bg-input rounded-lg px-3 py-2 text-sm" />
          <div className="flex gap-2">
            <button onClick={add} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm">{editing ? "Save" : "Add"}</button>
            {editing && <button onClick={() => { setEditing(null); setPhone(""); setLabel(""); }} className="px-3 py-2 rounded-lg bg-accent text-sm">Cancel</button>}
          </div>
        </div>
        <div className="text-[11px] text-muted-foreground mt-2">Include country code without "+" (e.g. 91 for India).</div>
      </div>

      <div className="rounded-2xl border border-border bg-card divide-y divide-border">
        {items.length === 0 && <div className="p-6 text-sm text-muted-foreground text-center">No numbers yet — add one above.</div>}
        {items.map((p) => (
          <div key={p.id} className="p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full grid place-items-center ${p.is_active ? "bg-emerald-500/15 text-emerald-600" : "bg-muted text-muted-foreground"}`}>
              <Phone className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-mono text-sm">+{p.phone}</div>
              <div className="text-xs text-muted-foreground">{p.label || "—"} {p.is_active && <span className="ml-2 text-emerald-600 font-semibold">• ACTIVE</span>}</div>
            </div>
            {!p.is_active && (
              <button onClick={() => setActive(p.id)} className="px-3 py-1.5 rounded-lg bg-accent text-xs flex items-center gap-1"><Check className="w-3 h-3" /> Set active</button>
            )}
            <button onClick={() => startEdit(p)} className="px-2 py-1.5 rounded-lg bg-accent text-xs"><Pencil className="w-3 h-3" /></button>
            <button onClick={() => del(p.id)} className="px-2 py-1.5 rounded-lg bg-destructive/10 text-destructive text-xs"><Trash2 className="w-3 h-3" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
