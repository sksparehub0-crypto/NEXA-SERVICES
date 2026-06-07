import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Trash2, Upload, Save } from "lucide-react";

export const Route = createFileRoute("/admin/services")({ component: ServicesPage });

type Service = { id: string; name: string; slug: string; description: string | null; base_price: number; image_url: string | null; icon: string | null; active: boolean; sort_order: number };

function ServicesPage() {
  const [items, setItems] = useState<Service[]>([]);
  const [editing, setEditing] = useState<Partial<Service> | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    const { data } = await supabase.from("services").select("*").order("sort_order");
    setItems((data as Service[]) ?? []);
  };

  useEffect(() => {
    load();
    const ch = supabase.channel("admin-services").on("postgres_changes", { event: "*", schema: "public", table: "services" }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const save = async () => {
    if (!editing?.name || !editing?.slug) return toast.error("Name and slug required");
    const row = { name: editing.name, slug: editing.slug, description: editing.description ?? null, base_price: Number(editing.base_price ?? 0), image_url: editing.image_url ?? null, icon: editing.icon ?? null, active: editing.active ?? true, sort_order: Number(editing.sort_order ?? 0) };
    const res = editing.id ? await supabase.from("services").update(row).eq("id", editing.id) : await supabase.from("services").insert(row);
    if (res.error) return toast.error(res.error.message);
    toast.success("Saved");
    setEditing(null);
  };

  const del = async (id: string) => {
    if (!confirm("Delete this service?")) return;
    const { error } = await supabase.from("services").delete().eq("id", id);
    if (error) toast.error(error.message); else toast.success("Deleted");
  };

  const upload = async (file: File) => {
    setUploading(true);
    const ext = file.name.split(".").pop();
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("service-images").upload(path, file);
    if (error) { setUploading(false); return toast.error(error.message); }
    const { data } = supabase.storage.from("service-images").getPublicUrl(path);
    setEditing((e) => ({ ...(e ?? {}), image_url: data.publicUrl }));
    setUploading(false);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">Services</h1>
          <p className="text-sm text-muted-foreground">Manage your service catalog</p>
        </div>
        <button onClick={() => setEditing({ active: true, base_price: 0, sort_order: items.length })} className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary text-primary-foreground text-sm font-medium">
          <Plus className="w-4 h-4" /> New Service
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((s) => (
          <div key={s.id} className="rounded-2xl border border-border bg-card overflow-hidden">
            {s.image_url ? <img src={s.image_url} alt={s.name} className="w-full h-40 object-cover" /> : <div className="w-full h-40 bg-muted" />}
            <div className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-semibold">{s.name}</div>
                  <div className="text-xs text-muted-foreground">{s.slug} • ${s.base_price}</div>
                </div>
                <span className={`text-[10px] px-2 py-1 rounded-full ${s.active ? "bg-emerald-500/15 text-emerald-600" : "bg-muted text-muted-foreground"}`}>{s.active ? "Active" : "Inactive"}</span>
              </div>
              <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{s.description}</p>
              <div className="flex gap-2 mt-4">
                <button onClick={() => setEditing(s)} className="flex-1 text-xs py-2 rounded-lg bg-accent">Edit</button>
                <button onClick={() => del(s.id)} className="px-3 py-2 rounded-lg bg-destructive/10 text-destructive"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" onClick={() => setEditing(null)}>
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold mb-4">{editing.id ? "Edit Service" : "New Service"}</h2>
            <div className="space-y-3 text-sm">
              <input placeholder="Name" value={editing.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-input outline-none" />
              <input placeholder="Slug (e.g. ac-repair)" value={editing.slug ?? ""} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-input outline-none" />
              <textarea placeholder="Description" value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-input outline-none min-h-[80px]" />
              <div className="grid grid-cols-2 gap-3">
                <input type="number" placeholder="Base price" value={editing.base_price ?? 0} onChange={(e) => setEditing({ ...editing, base_price: Number(e.target.value) })} className="px-3 py-2 rounded-lg bg-input outline-none" />
                <input type="number" placeholder="Sort order" value={editing.sort_order ?? 0} onChange={(e) => setEditing({ ...editing, sort_order: Number(e.target.value) })} className="px-3 py-2 rounded-lg bg-input outline-none" />
              </div>
              <input placeholder="Icon key (snowflake, zap, droplet, sparkles, paintbrush, wrench)" value={editing.icon ?? ""} onChange={(e) => setEditing({ ...editing, icon: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-input outline-none" />
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Image</label>
                {editing.image_url && <img src={editing.image_url} className="w-full h-32 object-cover rounded-lg mb-2" />}
                <label className="flex items-center justify-center gap-2 py-2 rounded-lg bg-accent cursor-pointer text-xs">
                  <Upload className="w-4 h-4" /> {uploading ? "Uploading…" : "Upload image"}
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
