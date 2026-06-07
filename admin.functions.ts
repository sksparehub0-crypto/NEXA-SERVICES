import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const requireAdmin = async (userId: string) => {
  const { data } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId);
  const roles = (data ?? []).map((r) => r.role);
  if (!roles.includes("admin") && !roles.includes("super_admin")) throw new Error("Forbidden");
  return roles;
};

export const claimSuperAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context;
    const { data: flag } = await supabaseAdmin.from("system_flags").select("value").eq("key", "super_admin_bootstrap").maybeSingle();
    if (flag && (flag.value as any)?.claimed) throw new Error("Super admin already claimed");
    await supabaseAdmin.from("user_roles").upsert({ user_id: userId, role: "super_admin" }, { onConflict: "user_id,role" });
    await supabaseAdmin.from("user_roles").upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role" });
    await supabaseAdmin.from("system_flags").upsert({ key: "super_admin_bootstrap", value: { claimed: true, user_id: userId } });
    return { ok: true };
  });

export const transferSuperAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ to_email: z.string().email() }).parse(d))
  .handler(async ({ data, context }) => {
    const roles = await requireAdmin(context.userId);
    if (!roles.includes("super_admin")) throw new Error("Only super admin can transfer");
    const { data: list } = await supabaseAdmin.auth.admin.listUsers();
    const target = list?.users.find((u) => u.email?.toLowerCase() === data.to_email.toLowerCase());
    if (!target) throw new Error("User not found. They must sign up first.");
    await supabaseAdmin.from("user_roles").upsert({ user_id: target.id, role: "super_admin" }, { onConflict: "user_id,role" });
    await supabaseAdmin.from("user_roles").upsert({ user_id: target.id, role: "admin" }, { onConflict: "user_id,role" });
    await supabaseAdmin.from("user_roles").delete().eq("user_id", context.userId).eq("role", "super_admin");
    await supabaseAdmin.from("system_flags").upsert({ key: "super_admin_bootstrap", value: { claimed: true, user_id: target.id } });
    return { ok: true };
  });

export const addAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ email: z.string().email() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.userId);
    const { data: list } = await supabaseAdmin.auth.admin.listUsers();
    const target = list?.users.find((u) => u.email?.toLowerCase() === data.email.toLowerCase());
    if (!target) throw new Error("User must sign up first");
    await supabaseAdmin.from("user_roles").upsert({ user_id: target.id, role: "admin" }, { onConflict: "user_id,role" });
    return { ok: true, user_id: target.id };
  });

export const removeAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ user_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const roles = await requireAdmin(context.userId);
    if (!roles.includes("super_admin")) throw new Error("Only super admin can remove admins");
    if (data.user_id === context.userId) throw new Error("Cannot remove yourself");
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.user_id).eq("role", "admin");
    return { ok: true };
  });

export const listAdmins = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.userId);
    const { data: roles } = await supabaseAdmin.from("user_roles").select("user_id, role").in("role", ["admin", "super_admin"]);
    const { data: list } = await supabaseAdmin.auth.admin.listUsers();
    const map = new Map(list?.users.map((u) => [u.id, { email: u.email, name: (u.user_metadata as any)?.full_name }]) ?? []);
    const byUser = new Map<string, { user_id: string; email?: string; name?: string; roles: string[] }>();
    (roles ?? []).forEach((r) => {
      const e = map.get(r.user_id);
      const cur = byUser.get(r.user_id) ?? { user_id: r.user_id, email: e?.email, name: e?.name, roles: [] as string[] };
      cur.roles.push(String(r.role));
      byUser.set(r.user_id, cur);
    });
    return { admins: Array.from(byUser.values()) };
  });
