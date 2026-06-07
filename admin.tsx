import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/providers/auth-provider";
import { LayoutDashboard, Wrench, Users, Calendar, Star, MessageSquare, ShieldCheck, ArrowLeft, Settings } from "lucide-react";

export const Route = createFileRoute("/admin")({
  component: AdminLayout,
});

const nav = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/admin/bookings", label: "Bookings", icon: Calendar },
  { to: "/admin/services", label: "Services", icon: Wrench },
  { to: "/admin/technicians", label: "Technicians", icon: Users },
  { to: "/admin/reviews", label: "Reviews", icon: Star },
  { to: "/admin/logs", label: "Messages", icon: MessageSquare },
  { to: "/admin/team", label: "Admin Team", icon: ShieldCheck },
  { to: "/admin/settings", label: "Company Settings", icon: Settings },
];

function AdminLayout() {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/login" });
    else if (!isAdmin && path !== "/admin") navigate({ to: "/admin" }); // allow claim page
  }, [loading, user, isAdmin, navigate, path]);

  if (loading) return <div className="min-h-screen grid place-items-center text-muted-foreground">Loading…</div>;
  if (!user) return null;

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      <aside className="w-60 border-r border-border bg-card/40 backdrop-blur p-4 flex flex-col gap-1 sticky top-0 h-screen">
        <Link to="/" className="flex items-center gap-2 px-2 py-3 mb-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-4 h-4" /> Back to site
        </Link>
        <div className="px-2 py-2 mb-2">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Nexa Admin</div>
        </div>
        {nav.map((n) => {
          const active = n.exact ? path === n.to : path.startsWith(n.to);
          return (
            <Link
              key={n.to}
              to={n.to}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition ${
                active ? "bg-primary text-primary-foreground" : "hover:bg-accent text-foreground/80"
              }`}
            >
              <n.icon className="w-4 h-4" />
              {n.label}
            </Link>
          );
        })}
      </aside>
      <main className="flex-1 p-6 md:p-10 overflow-x-hidden">
        <Outlet />
      </main>
    </div>
  );
}
