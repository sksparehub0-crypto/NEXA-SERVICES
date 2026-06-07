import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/providers/auth-provider";
import { Star, ArrowLeft } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/my-reviews")({ component: MyReviewsPage });

function MyReviewsPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [completed, setCompleted] = useState<any[]>([]);
  const [mine, setMine] = useState<any[]>([]);
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) { navigate({ to: "/login" }); return; }
    supabase.from("bookings").select("id, order_id, service_name, booking_date").eq("customer_id", user.id).eq("status", "work_completed").order("created_at", { ascending: false }).then(({ data }) => setCompleted(data ?? []));
    supabase.from("reviews").select("id, customer_id, customer_name, rating, text, avatar_url, approved, verified, created_at").eq("customer_id", user.id).order("created_at", { ascending: false }).then(({ data }) => setMine(data ?? []));
  }, [user, loading, navigate]);

  const submit = async () => {
    if (!user) return;
    if (text.trim().length < 5) return toast.error("Please write a short comment");
    setSubmitting(true);
    const name = (user.user_metadata as any)?.full_name || user.email?.split("@")[0] || "Customer";
    const { error } = await supabase.from("reviews").insert({
      customer_name: name,
      rating,
      text: text.trim(),
      avatar_url: (user.user_metadata as any)?.avatar_url ?? null,
    });
    setSubmitting(false);
    if (error) return toast.error(error.message);
    toast.success("Review submitted — pending approval");
    setText(""); setRating(5);
    supabase.from("reviews").select("id, customer_id, customer_name, rating, text, avatar_url, approved, verified, created_at").eq("customer_id", user.id).order("created_at", { ascending: false }).then(({ data }) => setMine(data ?? []));
  };

  const canReview = completed.length > 0;

  return (
    <div className="min-h-screen bg-background text-foreground p-6">
      <div className="max-w-3xl mx-auto">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6"><ArrowLeft className="w-4 h-4" /> Back to home</Link>
        <h1 className="text-3xl font-bold mb-1">My Reviews</h1>
        <p className="text-sm text-muted-foreground mb-6">Share your experience after a completed service.</p>

        <div className="rounded-2xl border border-border bg-card p-5 mb-8">
          <div className="font-semibold mb-3">Write a review</div>
          {!canReview ? (
            <div className="text-sm text-muted-foreground">You can submit a review only after a booking is marked completed by our team.</div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-1">
                {[1,2,3,4,5].map((n) => (
                  <button key={n} onClick={() => setRating(n)} type="button">
                    <Star className={`w-7 h-7 ${n <= rating ? "fill-amber-400 text-amber-400" : "text-muted"}`} />
                  </button>
                ))}
              </div>
              <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 1000))} rows={4} placeholder="Tell us about your experience…" className="w-full bg-input rounded-lg px-3 py-2 text-sm" />
              <div className="flex items-center justify-between">
                <div className="text-[11px] text-muted-foreground">{text.length}/1000</div>
                <button onClick={submit} disabled={submitting} className="px-5 py-2 rounded-full bg-primary text-primary-foreground text-sm disabled:opacity-50">{submitting ? "Submitting…" : "Submit Review"}</button>
              </div>
            </div>
          )}
        </div>

        <div className="font-semibold mb-3">Your reviews</div>
        <div className="space-y-3">
          {mine.length === 0 && <div className="text-sm text-muted-foreground">No reviews yet.</div>}
          {mine.map((r) => (
            <div key={r.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between">
                <div className="flex gap-0.5">{[...Array(5)].map((_, i) => <Star key={i} className={`w-3 h-3 ${i < r.rating ? "fill-amber-400 text-amber-400" : "text-muted"}`} />)}</div>
                <span className={`text-[10px] px-2 py-0.5 rounded-full ${r.approved ? "bg-emerald-500/15 text-emerald-600" : "bg-amber-500/15 text-amber-600"}`}>{r.approved ? "Approved" : "Pending"}</span>
              </div>
              <p className="text-sm mt-2">{r.text}</p>
              <div className="text-[10px] text-muted-foreground mt-2">{new Date(r.created_at).toLocaleString()}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
