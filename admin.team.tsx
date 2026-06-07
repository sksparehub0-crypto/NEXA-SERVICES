import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listAdmins, addAdmin, removeAdmin, transferSuperAdmin } from "@/lib/admin.functions";
import { useAuth } from "@/providers/auth-provider";
import { toast } from "sonner";
import { Crown, ShieldCheck, UserPlus, ArrowRightLeft, Trash2 } from "lucide-react";

export const Route = createFileRoute("/admin/team")({ component: TeamPage });

function TeamPage() {
  const { isSuperAdmin, refreshRoles } = useAuth();
  const list = useServerFn(listAdmins);
  const add = useServerFn(addAdmin);
  const remove = useServerFn(removeAdmin);
  const transfer = useServerFn(transferSuperAdmin);
  const [admins, setAdmins] = useState<any[]>([]);
  const [email, setEmail] = useState("");
  const [transferEmail, setTransferEmail] = useState("");

  const load = async () => {
    try { const res = await list(); setAdmins(res.admins); } catch (e: any) { toast.error(e?.message); }
  };
  useEffect(() => { load(); }, []);

  const onAdd = async () => {
    if (!email) return;
    try { await add({ data: { email } }); toast.success("Admin added"); setEmail(""); load(); }
    catch (e: any) { toast.error(e?.message); }
  };
  const onRemove = async (uid: string) => {
    if (!confirm("Remove admin privileges from this user?")) return;
    try { await remove({ data: { user_id: uid } }); toast.success("Removed"); load(); }
    catch (e: any) { toast.error(e?.message); }
  };
  const onTransfer = async () => {
    if (!transferEmail) return;
    if (!confirm(`Transfer Super Admin ownership to ${transferEmail}? You will lose super-admin rights.`)) return;
    try { await transfer({ data: { to_email: transferEmail } }); toast.success("Ownership transferred"); setTransferEmail(""); await refreshRoles(); load(); }
    catch (e: any) { toast.error(e?.message); }
  };

  return (
    <div>
      <h1 className="text-3xl font-bold mb-2">Admin Team</h1>
      <p className="text-sm text-muted-foreground mb-8">Manage who can access the admin dashboard.</p>

      <div className="grid md:grid-cols-2 gap-4 mb-8">
        <div className="rounded-2xl border border-border bg-card p-6">
          <div className="flex items-center gap-2 mb-2"><UserPlus className="w-4 h-4" /><h2 className="font-semibold">Add Admin</h2></div>
          <p className="text-xs text-muted-foreground mb-3">User must have signed up first.</p>
          <div className="flex gap-2">
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" className="flex-1 px-3 py-2 rounded-lg bg-input text-sm outline-none" />
            <button onClick={onAdd} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm">Add</button>
          </div>
        </div>

        {isSuperAdmin && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6">
            <div className="flex items-center gap-2 mb-2"><ArrowRightLeft className="w-4 h-4 text-amber-600" /><h2 className="font-semibold">Transfer Ownership</h2></div>
            <p className="text-xs text-muted-foreground mb-3">Permanently transfer Super Admin to another user. You will become a regular admin.</p>
            <div className="flex gap-2">
              <input value={transferEmail} onChange={(e) => setTransferEmail(e.target.value)} placeholder="new-owner@example.com" className="flex-1 px-3 py-2 rounded-lg bg-input text-sm outline-none" />
              <button onClick={onTransfer} className="px-4 py-2 rounded-lg bg-amber-500 text-white text-sm">Transfer</button>
            </div>
          </div>
        )}
      </div>

      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Current Team</h2>
      <div className="space-y-2">
        {admins.map((a) => {
          const isSuper = a.roles.includes("super_admin");
          return (
            <div key={a.user_id} className="rounded-xl border border-border bg-card p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {isSuper ? <Crown className="w-5 h-5 text-amber-500" /> : <ShieldCheck className="w-5 h-5 text-muted-foreground" />}
                <div>
                  <div className="font-medium">{a.name || a.email}</div>
                  <div className="text-xs text-muted-foreground">{a.email} • {a.roles.join(", ")}</div>
                </div>
              </div>
              {!isSuper && isSuperAdmin && (
                <button onClick={() => onRemove(a.user_id)} className="text-xs px-3 py-1.5 rounded-lg bg-destructive/10 text-destructive flex items-center gap-1"><Trash2 className="w-3 h-3" /> Remove</button>
              )}
            </div>
          );
        })}
        {admins.length === 0 && <div className="text-center text-muted-foreground py-12">No admins yet.</div>}
      </div>
    </div>
  );
}
