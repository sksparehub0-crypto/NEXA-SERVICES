import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Trash2, Upload, Save, Phone } from "lucide-react";

export const Route = createFileRoute("/admin/technicians")({ component: TechniciansPage });

type Tech = { id: string; name: string; phone: string; photo_url: string | null; service_id: string | null; status: "free" | "on_work"; active: boolean; current_booking_id: string | null };
type Service = { id: string; name: string };
type Tab = "all" | "free" | "on_work";

function TechniciansPage() {
  const [techs, setTechs] = useState<Tech[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [tab, setTab] = useState<Tab>("all");
  const [editing, setEditing] = useState<Partial<Tech> | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    const [{ data: t }, { data: s }] = await Promise.all([
      supabase.from("technicians").select("*").order("name"),
      supabase.from("services").select("id, name").eq("active", true).order("sort_order"),
    ]);
    setTechs((t as Tech[]) ?? []);
    setServices((s as Service[]) ?? []);
  };

  useEffect(() => {
    load();
    const ch = supabase.channel("admin-techs").on("postgres_changes", { event: "*", schema: "public", table: "technicians" }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const filtered = useMemo(() => tab === "all" ? techs : techs.filter((t) => t.status === tab), [techs, tab]);
  const grouped = useMemo(() => {
    const map = new Map<string, { service: Service | null; techs: Tech[] }>();
    services.forEach((s) => map.set(s.id, { service: s, techs: [] }));
    map.set("__none", { service: null, techs: [] });
    filtered.forEach((t) => {
      const key = t.service_id ?? "__none";
      if (!map.has(key)) map.set(key, { service: { id: key, name: "Unassigned" }, techs: [] });
      map.get(key)!.techs.push(t);
    });
    return Array.from(map.values()).filter((g) => g.techs.length > 0);
  }, [filtered, services]);

  const save = async () => {
    if (!editing?.name || !editing?.phone) return toast.error("Name and phone required");
    const row = { name: editing.name, phone: editing.phone, photo_url: editing.photo_url ?? null, service_id: editing.service_id ?? null, status: (editing.status ?? "free") as Tech["status"], active: editing.active ?? true };
    const res = editing.id ? await supabase.from("technicians").update(row).eq("id", editing.id) : await supabase.from("technicians").insert(row);
    if (res.error) return toast.error(res.error.message);
    toast.success("Saved");
    setEditing(null);
  };

  const del = async (id: string) => {
    if (!confirm("Delete this technician?")) return;
    const { error } = await supabase.from("technicians").delete().eq("id", id);
    if (error) toast.error(error.message); else toast.success("Deleted");
  };

  const upload = async (file: File) => {
    setUploading(true);
    const ext = file.name.split(".").pop();
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("technician-images").upload(path, file);
    if (error) { setUploading(false); return toast.error(error.message); }
    const { data } = supabase.storage.from("technician-images").getPublicUrl(path);
    setEditing((e) => ({ ...(e ?? {}), photo_url: data.publicUrl }));
    setUploading(false);
  };

  const counts = { all: techs.length, free: techs.filter((t) => t.status === "free").length, on_work: techs.filter((t) => t.status === "on_work").length };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Technicians</h1>
          <p className="text-sm text-muted-foreground">Auto-status updates when bookings are assigned/completed</p>
        </div>
        <button onClick={() => setEditing({ active: true, status: "free" })} className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary text-primary-foreground text-sm font-medium">
          <Plus className="w-4 h-4" /> Add Technician
        </button>
      </div>

      <div className="flex gap-2 mb-6">
        {(["all", "free", "on_work"] as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 rounded-full text-sm capitalize ${tab === t ? "bg-primary text-primary-foreground" : "bg-accent"}`}>
            {t === "on_work" ? "On Work" : t === "free" ? "Free" : "All"} ({counts[t]})
          </button>
        ))}
      </div>

      <div className="space-y-8">
        {grouped.map((g) => (
          <div key={g.service?.id ?? "none"}>
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">{g.service?.name ?? "Unassigned"}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {g.techs.map((t) => (
                <div key={t.id} className="rounded-2xl border border-border bg-card p-4 flex items-center gap-3">
                  {t.photo_url ? <img src={t.photo_url} alt={t.name} className="w-14 h-14 rounded-full object-cover" /> : <div className="w-14 h-14 rounded-full bg-muted grid place-items-center text-sm font-bold">{t.name[0]}</div>}
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{t.name}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1"><Phone className="w-3 h-3" />{t.phone}</div>
                    <span className={`inline-block mt-1 text-[10px] px-2 py-0.5 rounded-full ${t.status === "free" ? "bg-emerald-500/15 text-emerald-600" : "bg-amber-500/15 text-amber-600"}`}>{t.status === "free" ? "Free" : "On Work"}</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <button onClick={() => setEditing(t)} className="text-xs px-2 py-1 rounded bg-accent">Edit</button>
                    <button onClick={() => del(t.id)} className="text-xs px-2 py-1 rounded bg-destructive/10 text-destructive"><Trash2 className="w-3 h-3" /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        {grouped.length === 0 && <div className="text-center text-muted-foreground py-12">No technicians match this filter.</div>}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" onClick={() => setEditing(null)}>
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold mb-4">{editing.id ? "Edit Technician" : "New Technician"}</h2>
            <div className="space-y-3 text-sm">
              <input placeholder="Name" value={editing.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-input outline-none" />
              <input placeholder="Phone (+91...)" value={editing.phone ?? ""} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-input outline-none" />
              <select value={editing.service_id ?? ""} onChange={(e) => setEditing({ ...editing, service_id: e.target.value || null })} className="w-full px-3 py-2 rounded-lg bg-input outline-none">
                <option value="">— Service speciality —</option>
                {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Photo</label>
                {editing.photo_url && <img src={editing.photo_url} className="w-24 h-24 rounded-full object-cover mb-2" />}
                <label className="flex items-center justify-center gap-2 py-2 rounded-lg bg-accent cursor-pointer text-xs">
                  <Upload className="w-4 h-4" /> {uploading ? "Uploading…" : "Upload photo"}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
                </label>
              </div>
              <label className="flex items-center gap-2"><input type="checkbox" checked={editing.active ?? true} onChange={(e) => setEditing({ ...editing, active: e.target.checked })} /> Active</label>
            </div>
            <div className="flex gap-2 mt-6">
              <button onClick={() => setEditing(null)} className="flex-1 py-2 rounded-full bg-accent text-sm">Cancel</button>
              <button onClick={save} className="flex-1 py-2 rounded-full bg-primary text-primary-foreground text-sm flex items-center justify-center gap-2"><Save className="w-4 h-4" /> Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
