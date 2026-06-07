import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/providers/auth-provider";
import { claimSuperAdmin } from "@/lib/admin.functions";
import { toast } from "sonner";
import { Calendar, Users, Star, MessageSquare, Crown } from "lucide-react";

export const Route = createFileRoute("/admin/")({ component: Dashboard });

function Dashboard() {
  const { user, isAdmin, isSuperAdmin, refreshRoles } = useAuth();
  const [claimed, setClaimed] = useState<boolean | null>(null);
  const [stats, setStats] = useState({ bookings: 0, pending: 0, technicians: 0, reviews: 0, msgs: 0 });
  const claim = useServerFn(claimSuperAdmin);

  useEffect(() => {
    supabase.from("system_flags").select("value").eq("key", "super_admin_bootstrap").maybeSingle()
      .then(({ data }) => setClaimed(!!(data?.value as any)?.claimed));
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    const load = async () => {
      const [{ count: b }, { count: p }, { count: t }, { count: r }, { count: m }] = await Promise.all([
        supabase.from("bookings").select("*", { count: "exact", head: true }),
        supabase.from("bookings").select("*", { count: "exact", head: true }).in("status", ["pending", "confirmed"]),
        supabase.from("technicians").select("*", { count: "exact", head: true }).eq("active", true),
        supabase.from("reviews").select("id", { count: "exact", head: true }).eq("approved", false),
        supabase.from("communication_logs").select("*", { count: "exact", head: true }),
      ]);
      setStats({ bookings: b ?? 0, pending: p ?? 0, technicians: t ?? 0, reviews: r ?? 0, msgs: m ?? 0 });
    };
    load();
    const ch = supabase.channel("admin-dash")
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "technicians" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "reviews" }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [isAdmin]);

  const onClaim = async () => {
    try {
      await claim();
      toast.success("You are now Super Admin");
      await refreshRoles();
      setClaimed(true);
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to claim");
    }
  };

  // Bootstrap UI
  if (claimed === false) {
    return (
      <div className="max-w-xl mx-auto mt-20 text-center">
        <Crown className="w-12 h-12 mx-auto text-amber-500" />
        <h1 className="text-3xl font-bold mt-4">Claim Super Admin</h1>
        <p className="text-muted-foreground mt-2">
          No super admin exists yet. The first authenticated user can claim ownership of this platform.
          You are signed in as <b>{user?.email}</b>.
        </p>
        <button onClick={onClaim} className="mt-6 px-6 py-3 rounded-full bg-primary text-primary-foreground font-medium">
          Claim Super Admin
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto mt-20 text-center">
        <h1 className="text-2xl font-bold">Access Denied</h1>
        <p className="text-muted-foreground mt-2">Your account does not have admin privileges.</p>
      </div>
    );
  }

  const cards = [
    { label: "Total Bookings", value: stats.bookings, icon: Calendar, accent: "from-blue-500 to-indigo-500" },
    { label: "Pending Bookings", value: stats.pending, icon: Calendar, accent: "from-amber-500 to-orange-500" },
    { label: "Active Technicians", value: stats.technicians, icon: Users, accent: "from-emerald-500 to-teal-500" },
    { label: "Reviews to Moderate", value: stats.reviews, icon: Star, accent: "from-pink-500 to-rose-500" },
    { label: "Messages Logged", value: stats.msgs, icon: MessageSquare, accent: "from-violet-500 to-purple-500" },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">{isSuperAdmin ? "Super Admin" : "Admin"} • {user?.email}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="relative overflow-hidden rounded-2xl border border-border bg-card p-6">
            <div className={`absolute -right-8 -top-8 w-32 h-32 rounded-full bg-gradient-to-br ${c.accent} opacity-10 blur-2xl`} />
            <c.icon className="w-5 h-5 text-muted-foreground" />
            <div className="mt-4 text-4xl font-bold tracking-tight">{c.value}</div>
            <div className="text-sm text-muted-foreground mt-1">{c.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
