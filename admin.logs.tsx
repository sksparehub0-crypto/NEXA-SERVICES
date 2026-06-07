import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { MessageCircle } from "lucide-react";

export const Route = createFileRoute("/admin/logs")({ component: LogsPage });

type Log = { id: string; created_at: string; booking_id: string | null; recipient: string; channel: string; message_type: string; status: string; payload: any };

function LogsPage() {
  const [logs, setLogs] = useState<Log[]>([]);

  const load = async () => {
    const { data } = await supabase.from("communication_logs").select("*").order("created_at", { ascending: false }).limit(200);
    setLogs((data as Log[]) ?? []);
  };

  useEffect(() => {
    load();
    const ch = supabase.channel("admin-logs").on("postgres_changes", { event: "*", schema: "public", table: "communication_logs" }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  return (
    <div>
      <h1 className="text-3xl font-bold mb-2">Communication Logs</h1>
      <p className="text-sm text-muted-foreground mb-6">All outbound messages. WhatsApp integration is currently in placeholder mode — messages are composed and logged but not sent until Meta credentials are configured.</p>

      <div className="space-y-2">
        {logs.map((l) => (
          <div key={l.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-emerald-500" />
                <span className="text-xs font-mono">{l.channel}</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-accent capitalize">{l.message_type.replaceAll("_", " ")}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full ${l.status === "placeholder" ? "bg-amber-500/15 text-amber-600" : l.status === "delivered" ? "bg-emerald-500/15 text-emerald-600" : "bg-blue-500/15 text-blue-600"}`}>{l.status}</span>
              </div>
              <div className="text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString()}</div>
            </div>
            <div className="text-xs text-muted-foreground mt-2">To: {l.recipient}</div>
            {l.payload?.body && <pre className="mt-2 text-sm whitespace-pre-wrap bg-muted/50 rounded-lg p-3">{l.payload.body}</pre>}
          </div>
        ))}
        {logs.length === 0 && <div className="text-center text-muted-foreground py-12">No messages yet.</div>}
      </div>
    </div>
  );
}
