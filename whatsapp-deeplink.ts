/**
 * WhatsApp wa.me deep-link automation (no Meta API required).
 * Modular: swap `dispatch()` to call sendWhatsApp serverFn for real Cloud API later
 * without changing call sites.
 */
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** Default fallback; overridden at runtime by the active company phone from DB. */
const FALLBACK_PHONE = "918748984215";
let activePhoneCache = FALLBACK_PHONE;

/** Load active phone from company_phones; cached after first call. Safe to call repeatedly. */
export async function loadActiveCompanyPhone(): Promise<string> {
  try {
    const { data } = await supabase.from("company_phones").select("phone").eq("is_active", true).maybeSingle();
    if (data?.phone) activePhoneCache = data.phone;
  } catch { /* ignore */ }
  return activePhoneCache;
}

export const getAdminPhone = () => activePhoneCache;
export const getSupportPhone = () => activePhoneCache;

// Pre-warm cache in browser
if (typeof window !== "undefined") { loadActiveCompanyPhone(); }

export type WAMsg = {
  label: string;          // e.g. "Customer confirmation"
  phone: string;          // E.164 without + (e.g. 91XXXXXXXXXX)
  body: string;
  booking_id?: string;
  message_type: string;
};

const sanitize = (p: string) => (p || "").replace(/\D/g, "").replace(/^0+/, "");

export function waLink(phone: string, body: string): string {
  return `https://wa.me/${sanitize(phone)}?text=${encodeURIComponent(body)}`;
}

const origin = () => (typeof window !== "undefined" ? window.location.origin : "");

export function mapsLink(lat?: number | null, lng?: number | null, address?: string) {
  if (lat != null && lng != null) return `https://www.google.com/maps?q=${lat},${lng}`;
  if (address) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  return "";
}

export function composeCustomerBooking(b: {
  customer_name: string; order_id: string; service_name: string;
  booking_date: string; booking_slot: string; customer_phone: string;
  status?: string;
}): WAMsg {
  const body =
`🛎️ *Nexa Home Services*
Hi ${b.customer_name}, your booking is received ✅

*Booking ID:* ${b.order_id}
*Service:* ${b.service_name}
*Date:* ${b.booking_date}
*Slot:* ${b.booking_slot}
*Status:* ${(b.status || "pending").replaceAll("_", " ")}

Track your order: ${origin()}/?track=${b.order_id}
Support: +${getSupportPhone()}`;
  return { label: "Customer confirmation", phone: b.customer_phone, body, message_type: "booking_received" };
}

export function composeAdminAlert(b: {
  order_id: string; service_name: string; customer_name: string; customer_phone: string;
  booking_date: string; booking_slot: string; full_address: string;
  latitude?: number | null; longitude?: number | null;
}): WAMsg {
  const body =
`🚨 *New Booking Received*
*${b.order_id}* — ${b.service_name}

👤 ${b.customer_name} (+${sanitize(b.customer_phone)})
📅 ${b.booking_date} • ${b.booking_slot}
📍 ${b.full_address}
🗺️ ${mapsLink(b.latitude, b.longitude, b.full_address)}

Admin: ${origin()}/admin/bookings`;
  return { label: "Admin alert", phone: getAdminPhone(), body, message_type: "admin_alert" };
}

export function composeTechAssignedCustomer(b: {
  customer_name: string; customer_phone: string; order_id: string;
  tech_name: string; tech_phone: string; eta?: string | null;
}): WAMsg {
  const body =
`👨‍🔧 *Technician Assigned* — ${b.order_id}
Hi ${b.customer_name}, your technician is on the way.

*Name:* ${b.tech_name}
*Phone:* +${sanitize(b.tech_phone)}
*ETA:* ${b.eta || "30 mins"}

Live track: ${origin()}/?track=${b.order_id}
Support: +${getSupportPhone()}`;
  return { label: "Customer — technician assigned", phone: b.customer_phone, body, message_type: "technician_assigned" };
}

export function composeTechnicianJob(b: {
  tech_name: string; tech_phone: string; order_id: string; service_name: string;
  customer_name: string; customer_phone: string; full_address: string;
  booking_date: string; booking_slot: string; notes?: string | null;
  latitude?: number | null; longitude?: number | null;
}): WAMsg {
  const body =
`🧰 *New Job Assigned* — ${b.order_id}
Hi ${b.tech_name}, new job assigned to you.

*Service:* ${b.service_name}
*Customer:* ${b.customer_name}
*Phone:* +${sanitize(b.customer_phone)}
*Date / Slot:* ${b.booking_date} • ${b.booking_slot}
*Address:* ${b.full_address}
🗺️ Maps: ${mapsLink(b.latitude, b.longitude, b.full_address)}
${b.notes ? `\n📝 Notes: ${b.notes}` : ""}

Booking ID: ${b.order_id}`;
  return { label: "Technician job details", phone: b.tech_phone, body, message_type: "technician_job" };
}

/** Log message to communication_logs (best-effort, never throws). */
async function logMessage(m: WAMsg) {
  try {
    await supabase.from("communication_logs").insert({
      booking_id: m.booking_id ?? null,
      recipient: m.phone,
      channel: "whatsapp",
      message_type: m.message_type,
      status: "deeplink_opened",
      payload: { body: m.body, label: m.label },
    } as any);
  } catch { /* ignore — RLS may block anon; safe to skip */ }
}

/**
 * Open WhatsApp deep links. First opens immediately in the user-gesture tab;
 * remaining messages are surfaced as toast actions so the user can click each
 * (browsers block multiple auto-popups).
 */
export async function dispatchWhatsApp(messages: WAMsg[]) {
  if (!messages.length) return;
  messages.forEach(logMessage);

  const [first, ...rest] = messages;
  try {
    window.open(waLink(first.phone, first.body), "_blank", "noopener,noreferrer");
  } catch { /* noop */ }
  toast.success(`WhatsApp opened: ${first.label}`);

  rest.forEach((m) => {
    toast(`Send WhatsApp: ${m.label}`, {
      duration: 15000,
      action: {
        label: "Open",
        onClick: () => window.open(waLink(m.phone, m.body), "_blank", "noopener,noreferrer"),
      },
    });
  });
}
