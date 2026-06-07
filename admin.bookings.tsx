import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { sendWhatsApp } from "@/lib/whatsapp.functions";
import { dispatchWhatsApp, composeTechAssignedCustomer, composeTechnicianJob } from "@/lib/whatsapp-deeplink";
import { MapPin, Phone, Calendar, Clock, Mail, Trash2 } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";

export const Route = createFileRoute("/admin/bookings")({ component: BookingsPage });

type Status = "pending" | "confirmed" | "technician_assigned" | "technician_coming" | "work_started" | "work_in_progress" | "work_completed" | "cancelled";
const STATUSES: Status[] = ["pending", "confirmed", "technician_assigned", "technician_coming", "work_started", "work_in_progress", "work_completed", "cancelled"];

type Booking = any;
type Tech = { id: string; name: string; phone: string; status: "free" | "on_work"; service_id: string | null };

function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [techs, setTechs] = useState<Tech[]>([]);
  const [filter, setFilter] = useState<Status | "all">("all");
  const [open, setOpen] = useState<Booking | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Booking | null>(null);
  const { isAdmin } = useAuth();
  const sendWa = useServerFn(sendWhatsApp);

  const deleteBooking = async (b: Booking) => {
    const { error } = await supabase.from("bookings").delete().eq("id", b.id);
    if (error) return toast.error(error.message);
    toast.success(`Booking ${b.order_id} deleted`);
    setConfirmDelete(null);
    if (open?.id === b.id) setOpen(null);
    load();
  };

  const load = async () => {
    const [{ data: b }, { data: t }] = await Promise.all([
      supabase.from("bookings").select("*, technician:technicians(id,name,phone,status), service:services(id,name)").order("created_at", { ascending: false }).limit(200),
      supabase.from("technicians").select("id,name,phone,status,service_id").eq("active", true),
    ]);
    setBookings(b ?? []);
    setTechs((t as Tech[]) ?? []);
  };

  useEffect(() => {
    load();
    const ch = supabase.channel("admin-bookings")
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "technicians" }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const filtered = useMemo(() => filter === "all" ? bookings : bookings.filter((b) => b.status === filter), [bookings, filter]);

  const setStatus = async (b: Booking, status: Status) => {
    const { error } = await supabase.from("bookings").update({ status }).eq("id", b.id);
    if (error) return toast.error(error.message);
    toast.success(`Status → ${status}`);
    await sendWa({ data: { booking_id: b.id, recipient: b.customer_phone, message_type: status === "work_completed" ? "work_completed" : status === "technician_coming" ? "technician_coming" : status === "work_started" ? "work_started" : status === "cancelled" ? "cancelled" : "booking_confirmed",
      vars: { name: b.customer_name, order_id: b.order_id, service: b.service_name, eta: b.eta ?? "30 mins", review_url: `${typeof window !== "undefined" ? window.location.origin : ""}/?track=${b.order_id}`, date: b.booking_date, slot: b.booking_slot, address: b.full_address } } }).catch(() => {});
  };

  const assign = async (b: Booking, techId: string) => {
    const tech = techs.find((t) => t.id === techId);
    if (!tech) return;
    const { error } = await supabase.from("bookings").update({ technician_id: techId, status: "technician_assigned" }).eq("id", b.id);
    if (error) return toast.error(error.message);
    toast.success(`Assigned to ${tech.name}`);
    sendWa({ data: { booking_id: b.id, recipient: b.customer_phone, message_type: "technician_assigned", vars: { name: b.customer_name, order_id: b.order_id, tech_name: tech.name, tech_phone: tech.phone } } }).catch(() => {});
    await dispatchWhatsApp([
      { ...composeTechAssignedCustomer({
          customer_name: b.customer_name, customer_phone: b.customer_phone, order_id: b.order_id,
          tech_name: tech.name, tech_phone: tech.phone, eta: b.eta,
        }), booking_id: b.id },
      { ...composeTechnicianJob({
          tech_name: tech.name, tech_phone: tech.phone, order_id: b.order_id, service_name: b.service_name,
          customer_name: b.customer_name, customer_phone: b.customer_phone, full_address: b.full_address,
          booking_date: b.booking_date, booking_slot: b.booking_slot, notes: b.notes,
          latitude: b.latitude, longitude: b.longitude,
        }), booking_id: b.id },
    ]);
  };

  const counts: Record<string, number> = { all: bookings.length };
  STATUSES.forEach((s) => counts[s] = bookings.filter((b) => b.status === s).length);

  const statusColor = (s: Status) => ({
    pending: "bg-amber-500/15 text-amber-600",
    confirmed: "bg-blue-500/15 text-blue-600",
    technician_assigned: "bg-indigo-500/15 text-indigo-600",
    technician_coming: "bg-violet-500/15 text-violet-600",
    work_started: "bg-purple-500/15 text-purple-600",
    work_in_progress: "bg-fuchsia-500/15 text-fuchsia-600",
    work_completed: "bg-emerald-500/15 text-emerald-600",
    cancelled: "bg-red-500/15 text-red-600",
  } as Record<Status, string>)[s];

  return (
    <div>
      <h1 className="text-3xl font-bold mb-2">Bookings</h1>
      <p className="text-sm text-muted-foreground mb-6">Live updates • Assign technicians • Send WhatsApp updates</p>

      <div className="flex flex-wrap gap-2 mb-6">
        {(["all", ...STATUSES] as const).map((s) => (
          <button key={s} onClick={() => setFilter(s as any)} className={`px-3 py-1.5 rounded-full text-xs capitalize ${filter === s ? "bg-primary text-primary-foreground" : "bg-accent"}`}>
            {s.replaceAll("_", " ")} ({counts[s] ?? 0})
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.map((b) => (
          <div key={b.id} className="rounded-2xl border border-border bg-card p-4 hover:border-primary/30 transition cursor-pointer" onClick={() => setOpen(b)}>
            <div className="flex items-start justify-between flex-wrap gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-muted-foreground">{b.order_id}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full capitalize ${statusColor(b.status)}`}>{b.status.replaceAll("_", " ")}</span>
                </div>
                <div className="font-semibold mt-1">{b.customer_name} • {b.service_name}</div>
                <div className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-3">
                  <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{b.customer_phone}</span>
                  {b.customer_email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{b.customer_email}</span>}
                  <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{b.booking_date}</span>
                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{b.booking_slot}</span>
                </div>
                <div className="text-xs text-muted-foreground mt-1 flex items-start gap-1"><MapPin className="w-3 h-3 mt-0.5" />{b.full_address}</div>
              </div>
              <div className="flex flex-col items-end gap-2">
                {b.technician && <div className="text-right text-xs"><div className="text-muted-foreground">Technician</div><div className="font-medium">{b.technician.name}</div></div>}
                {isAdmin && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setConfirmDelete(b); }}
                    className="text-[11px] flex items-center gap-1 px-2 py-1 rounded-full bg-red-500/10 text-red-600 hover:bg-red-500/20 transition"
                    aria-label="Delete booking"
                  >
                    <Trash2 className="w-3 h-3" /> Delete
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && <div className="text-center text-muted-foreground py-12">No bookings.</div>}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" onClick={() => setOpen(null)}>
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="font-mono text-xs text-muted-foreground">{open.order_id}</div>
                <h2 className="text-xl font-bold">{open.customer_name}</h2>
              </div>
              <span className={`text-xs px-3 py-1 rounded-full capitalize ${statusColor(open.status)}`}>{open.status.replaceAll("_", " ")}</span>
            </div>
            <div className="grid md:grid-cols-2 gap-3 text-sm mb-6">
              <div><div className="text-muted-foreground text-xs">Service</div><div>{open.service_name}</div></div>
              <div><div className="text-muted-foreground text-xs">Phone</div><div>{open.customer_phone}</div></div>
              <div><div className="text-muted-foreground text-xs">Email</div><div>{open.customer_email ?? "—"}</div></div>
              <div><div className="text-muted-foreground text-xs">Date / Slot</div><div>{open.booking_date} • {open.booking_slot}</div></div>
              <div><div className="text-muted-foreground text-xs">ETA</div><div>{open.eta ?? "—"}</div></div>
              <div className="md:col-span-2"><div className="text-muted-foreground text-xs">Address</div><div>{open.full_address}</div></div>
              {open.notes && <div className="md:col-span-2"><div className="text-muted-foreground text-xs">Notes</div><div>{open.notes}</div></div>}
            </div>

            <div className="mb-6">
              <div className="text-sm font-semibold mb-2">Assign Technician</div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {techs.filter((t) => !open.service_id || !t.service_id || t.service_id === open.service_id).map((t) => (
                  <button key={t.id} onClick={() => assign(open, t.id)} disabled={t.status === "on_work"} className={`text-left p-3 rounded-lg border transition ${open.technician_id === t.id ? "border-primary bg-primary/5" : "border-border"} ${t.status === "on_work" ? "opacity-50" : "hover:border-primary/50"}`}>
                    <div className="font-medium text-sm">{t.name}</div>
                    <div className="text-xs text-muted-foreground">{t.phone}</div>
                    <span className={`text-[10px] mt-1 inline-block px-2 py-0.5 rounded-full ${t.status === "free" ? "bg-emerald-500/15 text-emerald-600" : "bg-amber-500/15 text-amber-600"}`}>{t.status}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-sm font-semibold mb-2">Update Status</div>
              <div className="flex flex-wrap gap-2">
                {STATUSES.map((s) => (
                  <button key={s} onClick={() => setStatus(open, s)} className={`text-xs px-3 py-1.5 rounded-full capitalize ${open.status === s ? "bg-primary text-primary-foreground" : "bg-accent hover:bg-accent/80"}`}>
                    {s.replaceAll("_", " ")}
                  </button>
                ))}
              </div>
            </div>

            {isAdmin && (
              <div className="mt-6 pt-6 border-t border-border flex justify-end">
                <button
                  onClick={() => setConfirmDelete(open)}
                  className="text-xs flex items-center gap-2 px-4 py-2 rounded-full bg-red-500/10 text-red-600 hover:bg-red-500/20 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete booking
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-[60] bg-black/70 grid place-items-center p-4" onClick={() => setConfirmDelete(null)}>
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="text-lg font-bold mb-2">Delete booking?</div>
            <p className="text-sm text-muted-foreground mb-1">
              This will permanently delete <span className="font-mono text-foreground">{confirmDelete.order_id}</span>.
            </p>
            <p className="text-xs text-muted-foreground mb-5">This action cannot be undone.</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmDelete(null)} className="text-xs px-4 py-2 rounded-full bg-accent hover:bg-accent/80">Cancel</button>
              <button onClick={() => deleteBooking(confirmDelete)} className="text-xs px-4 py-2 rounded-full bg-red-600 text-white hover:bg-red-700">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
