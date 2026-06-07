import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Check, X, Star, BadgeCheck } from "lucide-react";

export const Route = createFileRoute("/admin/reviews")({ component: ReviewsPage });

type Review = { id: string; customer_name: string; rating: number; text: string; avatar_url: string | null; approved: boolean; verified: boolean; created_at: string };

function ReviewsPage() {
  const [items, setItems] = useState<Review[]>([]);
  const [tab, setTab] = useState<"pending" | "approved" | "all">("pending");

  const load = async () => {
    const { data } = await supabase.from("reviews").select("id, customer_name, rating, text, avatar_url, approved, verified, created_at").order("created_at", { ascending: false });
    setItems((data as Review[]) ?? []);
  };

  useEffect(() => {
    load();
    const ch = supabase.channel("admin-reviews").on("postgres_changes", { event: "*", schema: "public", table: "reviews" }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const toggle = async (r: Review, field: "approved" | "verified") => {
    const patch = field === "approved" ? { approved: !r.approved } : { verified: !r.verified };
    const { error } = await supabase.from("reviews").update(patch).eq("id", r.id);
    if (error) toast.error(error.message);
  };

  const del = async (id: string) => {
    if (!confirm("Delete this review?")) return;
    const { error } = await supabase.from("reviews").delete().eq("id", id);
    if (error) toast.error(error.message); else toast.success("Deleted");
  };

  const filtered = tab === "all" ? items : tab === "approved" ? items.filter((r) => r.approved) : items.filter((r) => !r.approved);

  return (
    <div>
      <h1 className="text-3xl font-bold mb-2">Reviews</h1>
      <p className="text-sm text-muted-foreground mb-6">Moderate customer reviews. Only approved reviews appear on the homepage.</p>

      <div className="flex gap-2 mb-6">
        {(["pending", "approved", "all"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 rounded-full text-sm capitalize ${tab === t ? "bg-primary text-primary-foreground" : "bg-accent"}`}>{t} ({t === "all" ? items.length : t === "approved" ? items.filter((r) => r.approved).length : items.filter((r) => !r.approved).length})</button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((r) => (
          <div key={r.id} className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-start gap-3">
              {r.avatar_url ? <img src={r.avatar_url} className="w-10 h-10 rounded-full object-cover" /> : <div className="w-10 h-10 rounded-full bg-muted grid place-items-center text-sm font-bold">{r.customer_name[0]}</div>}
              <div className="flex-1">
                <div className="flex items-center gap-1">
                  <div className="font-semibold">{r.customer_name}</div>
                  {r.verified && <BadgeCheck className="w-4 h-4 text-blue-500" />}
                </div>
                <div className="flex items-center gap-0.5 mt-0.5">
                  {[...Array(5)].map((_, i) => <Star key={i} className={`w-3 h-3 ${i < r.rating ? "fill-amber-400 text-amber-400" : "text-muted"}`} />)}
                </div>
                <p className="text-sm text-muted-foreground mt-2">{r.text}</p>
                <div className="text-[10px] text-muted-foreground mt-2">{new Date(r.created_at).toLocaleString()}</div>
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button onClick={() => toggle(r, "approved")} className={`flex-1 text-xs py-2 rounded-lg flex items-center justify-center gap-1 ${r.approved ? "bg-emerald-500/15 text-emerald-600" : "bg-accent"}`}>
                <Check className="w-3 h-3" /> {r.approved ? "Approved" : "Approve"}
              </button>
              <button onClick={() => toggle(r, "verified")} className={`flex-1 text-xs py-2 rounded-lg flex items-center justify-center gap-1 ${r.verified ? "bg-blue-500/15 text-blue-600" : "bg-accent"}`}>
                <BadgeCheck className="w-3 h-3" /> {r.verified ? "Verified" : "Verify"}
              </button>
              <button onClick={() => del(r.id)} className="px-3 py-2 rounded-lg bg-destructive/10 text-destructive"><X className="w-3 h-3" /></button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && <div className="col-span-full text-center text-muted-foreground py-12">No reviews.</div>}
      </div>
    </div>
  );
}
