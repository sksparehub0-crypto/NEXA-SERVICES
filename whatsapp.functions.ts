import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * WhatsApp service layer — PLACEHOLDER.
 * Architecture is modular and ready for Meta WhatsApp Cloud API.
 * Today: every outgoing message is composed dynamically and logged to communication_logs.
 * Switch to live sending later by setting WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID
 * and flipping the `delivered` branch below to call the Graph API.
 */

const TemplateInput = z.object({
  booking_id: z.string().uuid().optional(),
  recipient: z.string().min(5).max(20),
  message_type: z.enum([
    "booking_received",
    "booking_confirmed",
    "technician_assigned",
    "technician_coming",
    "work_started",
    "work_completed",
    "cancelled",
    "review_request",
    "custom",
  ]),
  vars: z.record(z.string(), z.string()).optional(),
  custom_body: z.string().max(2000).optional(),
});

function compose(type: string, vars: Record<string, string> = {}, custom?: string): string {
  const v = (k: string, d = "") => vars[k] ?? d;
  switch (type) {
    case "booking_received":
      return `🛎️ *Nexa Home Services*\nHi ${v("name", "there")}, we received your booking *${v("order_id")}* for ${v("service")}.\nWe'll confirm shortly. Track: ${v("track_url")}`;
    case "booking_confirmed":
      return `✅ *Booking Confirmed* — ${v("order_id")}\nService: ${v("service")}\nDate: ${v("date")} • Slot: ${v("slot")}\nAddress: ${v("address")}`;
    case "technician_assigned":
      return `👨‍🔧 Technician *${v("tech_name")}* assigned to your booking ${v("order_id")}.\nContact: ${v("tech_phone")}`;
    case "technician_coming":
      return `🚗 Your technician is on the way. ETA ${v("eta", "30 mins")}. Booking ${v("order_id")}.`;
    case "work_started":
      return `🔧 Work has started on booking ${v("order_id")}. You'll be notified upon completion.`;
    case "work_completed":
      return `🎉 Work completed for booking ${v("order_id")}. Thank you for choosing Nexa! Please rate your experience: ${v("review_url")}`;
    case "cancelled":
      return `❌ Booking ${v("order_id")} has been cancelled. ${v("reason", "")}`;
    case "review_request":
      return `⭐ How was your experience with Nexa? Leave a review: ${v("review_url")}`;
    case "custom":
      return custom ?? "";
    default:
      return custom ?? "Message from Nexa Home Services";
  }
}

export const sendWhatsApp = createServerFn({ method: "POST" })
  .inputValidator((d) => TemplateInput.parse(d))
  .handler(async ({ data }) => {
    const body = compose(data.message_type, data.vars, data.custom_body);
    const hasCreds = !!process.env.WHATSAPP_ACCESS_TOKEN && !!process.env.WHATSAPP_PHONE_NUMBER_ID;

    // Log every attempt (queued/delivered/failed) so admins can audit.
    const status = hasCreds ? "queued" : "placeholder";
    const { data: log, error } = await supabaseAdmin
      .from("communication_logs")
      .insert({
        booking_id: data.booking_id ?? null,
        recipient: data.recipient,
        channel: "whatsapp",
        message_type: data.message_type,
        status,
        payload: { body, vars: data.vars ?? {} },
      })
      .select()
      .single();
    if (error) throw new Error(error.message);

    // TODO: when WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID are set,
    // POST to https://graph.facebook.com/v20.0/{phone_number_id}/messages here
    // and update the log row status to 'delivered' or 'failed'.

    return { ok: true, log_id: log.id, body, status };
  });
