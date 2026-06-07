import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Snowflake, Zap, Droplet, Sparkles, Paintbrush, Wrench, Phone, MessageCircle, Moon, Sun, Search, Star, ShieldCheck, Clock, CreditCard, Award } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useTheme } from "@/providers/theme-provider";
import { useAuth } from "@/providers/auth-provider";
import { useActiveCompanyPhone } from "@/hooks/use-company-phone";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Nexa Home Services — Premium Home Services, Delivered" },
      { name: "description", content: "Verified professionals at your doorstep — AC repair, electrical, plumbing, cleaning, painting. Book in 30 seconds." },
      { property: "og:title", content: "Nexa Home Services" },
      { property: "og:description", content: "Premium home services delivered. AC, plumbing, cleaning, painting and more." },
    ],
  }),
  component: Home,
});

const iconMap: Record<string, any> = { snowflake: Snowflake, zap: Zap, droplet: Droplet, sparkles: Sparkles, paintbrush: Paintbrush, wrench: Wrench };

function Home() {
  const [services, setServices] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [trackId, setTrackId] = useState("");
  const [trackResult, setTrackResult] = useState<any>(null);
  const [myBookings, setMyBookings] = useState<any[]>([]);
  const [bookingOpen, setBookingOpen] = useState<any>(null);
  const { theme, toggle } = useTheme();
  const { user, isAdmin, signOut } = useAuth();
  const companyPhone = useActiveCompanyPhone();
  const navigate = useNavigate();

  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewText, setReviewText] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadReviews = () => supabase.from("reviews").select("id, customer_name, rating, text, avatar_url, approved, verified, created_at").order("created_at", { ascending: false }).then(({ data }) => setReviews(data ?? []));

  useEffect(() => {
    supabase.from("services").select("*").eq("active", true).order("sort_order").then(({ data }) => setServices(data ?? []));
    loadReviews();
  }, []);

  const openReviewModal = () => {
    if (!user) { toast.info("Please log in to add a review."); navigate({ to: "/login" }); return; }
    setReviewText("");
    setReviewModalOpen(true);
  };

  const submitReview = async () => {
    if (!user) return;
    if (reviewText.trim().length < 3) { toast.error("Please write your review"); return; }
    setSubmittingReview(true);
    const name = (user.user_metadata as any)?.full_name || user.email?.split("@")[0] || "Customer";
    const { data, error } = await supabase.from("reviews").insert({
      customer_name: name,
      rating: 5,
      text: reviewText.trim(),
      avatar_url: (user.user_metadata as any)?.avatar_url ?? null,
    }).select("id, customer_name, rating, text, avatar_url, approved, verified, created_at").single();
    setSubmittingReview(false);
    if (error) { toast.error(error.message); return; }
    setReviews((prev) => [data, ...prev]);
    setReviewModalOpen(false);
    setReviewText("");
    toast.success("Review submitted");
  };

  // Load + realtime subscribe to current user's own bookings
  useEffect(() => {
    if (!user) { setMyBookings([]); return; }
    const load = () => supabase
      .from("bookings")
      .select("id, order_id, service_name, status, booking_date, booking_slot, created_at")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10)
      .then(({ data }) => setMyBookings(data ?? []));
    load();
    const ch = supabase.channel(`my-bookings-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings", filter: `customer_id=eq.${user.id}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  const track = async () => {
    if (!trackId.trim()) return;
    const { data } = await supabase.from("bookings").select("*, technician:technicians(*)").eq("order_id", trackId.trim().toUpperCase()).maybeSingle();
    setTrackResult(data || { notFound: true });
  };

  const openBooking = (s: any) => {
    if (!user) {
      toast.info("Please log in to book a service.");
      navigate({ to: "/login" });
      return;
    }
    setBookingOpen(s);
  };


  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* NAVBAR */}
      <nav className="fixed top-0 inset-x-0 z-50 glass-strong">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-brand grid place-items-center text-primary-foreground font-bold">N</div>
            <span className="font-display font-semibold">Nexa Services</span>
          </Link>
          <div className="hidden md:flex items-center gap-6 text-sm">
            <a href="#home" className="hover:text-primary transition">Home</a>
            <a href="#services" className="hover:text-primary transition">Services</a>
            <a href="#track" className="hover:text-primary transition">Track Order</a>
            <a href="#about" className="hover:text-primary transition">About</a>
            <a href="#contact" className="hover:text-primary transition">Contact</a>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={toggle} className="w-9 h-9 rounded-full glass grid place-items-center hover:scale-105 transition">
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {isAdmin && <Link to="/admin" className="text-xs px-3 py-1.5 rounded-full bg-accent">Admin</Link>}
            {user ? (
              <button onClick={signOut} className="text-xs px-3 py-1.5 rounded-full glass">Sign out</button>
            ) : (
              <Link to="/login" className="text-xs px-3 py-1.5 rounded-full bg-brand text-primary-foreground">Login</Link>
            )}
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section id="home" className="bg-hero pt-32 pb-20 px-6">
        <div className="max-w-7xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <div className="inline-flex items-center gap-2 glass px-3 py-1.5 rounded-full text-xs mb-6">
              <Star className="w-3 h-3 fill-gold text-gold" /> Trusted by 50,000+ homes
            </div>
            <h1 className="text-5xl md:text-7xl font-bold tracking-tight max-w-3xl leading-[1.05]">
              Premium home<br />services, <span className="text-gradient">delivered.</span>
            </h1>
            <p className="mt-6 text-muted-foreground max-w-xl text-lg">
              Verified professionals at your doorstep — AC repair, electrical, plumbing, cleaning, painting and more. Book in 30 seconds.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#services" className="px-6 py-3 rounded-full bg-brand text-primary-foreground font-medium shadow-elegant hover:scale-[1.02] transition">Book a service →</a>
              <a href="#services" className="px-6 py-3 rounded-full glass font-medium">Explore services</a>
            </div>
            <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-3 max-w-3xl">
              {[["50,000+", "Happy Customers"],["100+", "Professionals"],["★ 4.9", "Rating"],["24/7", "Support"]].map(([n, l]) => (
                <div key={l} className="glass rounded-xl px-4 py-3">
                  <div className="text-xl font-semibold">{n}</div>
                  <div className="text-xs text-muted-foreground">{l}</div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* SERVICES */}
      <section id="services" className="py-20 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="mb-10">
            <div className="text-xs tracking-[0.2em] text-primary font-semibold mb-2">OUR SERVICES</div>
            <h2 className="text-4xl font-bold">Everything your home needs.</h2>
            <p className="text-muted-foreground mt-2">Hand-picked professionals. Fixed pricing. Same-day service.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {services.map((s) => {
              const Icon = iconMap[s.icon] || Wrench;
              return (
                <motion.div key={s.id} whileHover={{ y: -4 }} className="glass rounded-2xl overflow-hidden">
                  <div className="h-32 bg-brand grid place-items-center">
                    <Icon className="w-12 h-12 text-primary-foreground/90" />
                  </div>
                  <div className="p-5">
                    <div className="font-semibold text-lg">{s.name}</div>
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{s.description}</p>
                    <div className="mt-4 flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">From ₹{s.base_price}</span>
                      <button onClick={() => openBooking(s)} className="px-4 py-2 rounded-full bg-brand text-primary-foreground text-sm">Book Now →</button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Trust badges */}
          <div className="mt-16 flex flex-wrap justify-center gap-3">
            {[[ShieldCheck,"Verified Pros"],[Clock,"Fast Service"],[Phone,"24/7 Support"],[CreditCard,"Safe Payments"],[Award,"Guarantee"]].map(([I,l]: any) => (
              <div key={l} className="glass rounded-full px-4 py-2 text-sm flex items-center gap-2">
                <I className="w-4 h-4 text-primary" /> {l}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TRACK */}
      <section id="track" className="py-20 px-6">
        <div className="max-w-2xl mx-auto text-center">
          <div className="text-xs tracking-[0.2em] text-primary font-semibold mb-2">REAL-TIME TRACKING</div>
          <h2 className="text-4xl font-bold">Track your booking</h2>
          <p className="text-muted-foreground mt-2">Enter your Order ID to see live updates.</p>
          <div className="mt-8 glass-strong rounded-2xl p-6 shadow-elegant">
            <div className="flex gap-2">
              <div className="flex-1 flex items-center gap-2 px-4 rounded-full bg-input">
                <Search className="w-4 h-4 text-muted-foreground" />
                <input value={trackId} onChange={(e) => setTrackId(e.target.value)} placeholder="NHS-2026-1045" className="bg-transparent flex-1 py-3 outline-none text-sm" />
              </div>
              <button onClick={track} className="px-6 rounded-full bg-brand text-primary-foreground text-sm font-medium">Track</button>
            </div>
            <div className="mt-6 text-sm text-muted-foreground">
              {!trackResult && "Enter an Order ID to start tracking."}
              {trackResult?.notFound && "Order not found."}
              {trackResult && !trackResult.notFound && (
                <div className="text-left space-y-1 text-foreground">
                  <div className="font-semibold">{trackResult.order_id} — {trackResult.service_name}</div>
                  <div className="text-xs text-muted-foreground">{trackResult.booking_date} · {trackResult.booking_slot}</div>
                  <div className="inline-block mt-2 px-3 py-1 rounded-full bg-accent text-xs">{trackResult.status}</div>
                  {trackResult.technician && <div className="text-xs mt-2">Technician: {trackResult.technician.name} · {trackResult.technician.phone}</div>}
                </div>
              )}
            </div>

            {user && myBookings.length > 0 && (
              <div className="mt-6 text-left">
                <div className="text-xs font-semibold text-muted-foreground mb-2">YOUR BOOKINGS</div>
                <div className="space-y-2">
                  {myBookings.map((b) => (
                    <div key={b.id} className="rounded-xl bg-accent/30 p-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{b.service_name}</div>
                        <div className="text-[11px] text-muted-foreground font-mono">{b.order_id}</div>
                        <div className="text-[11px] text-muted-foreground">{b.booking_date} · {b.booking_slot}</div>
                      </div>
                      <span className="text-[10px] px-2 py-1 rounded-full bg-background capitalize whitespace-nowrap">{String(b.status).replaceAll("_", " ")}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>


      {/* FAQ */}
      <section className="py-20 px-6">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-8">Questions, answered.</h2>
          <div className="space-y-3">
            {[
              ["How do I book a service?", "Pick any service on the homepage, fill in your address and contact info, and confirm. You'll get an Order ID instantly."],
              ["Can I track my booking?", "Yes — use the Track Order section with your NHS Order ID for live status updates."],
              ["What payment methods are accepted?", "Cash, UPI, cards and net banking after service completion."],
              ["Is there a service warranty?", "All services come with a 30-day satisfaction guarantee."],
            ].map(([q, a]) => (
              <details key={q} className="glass rounded-xl p-4 group">
                <summary className="cursor-pointer font-medium text-sm flex justify-between">{q}<span className="group-open:rotate-180 transition">⌃</span></summary>
                <p className="text-sm text-muted-foreground mt-2">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CUSTOMER REVIEWS — directly above footer */}
      <section id="reviews" className="py-20 px-6 border-t border-border">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center justify-between mb-8 flex-wrap gap-3">
            <div>
              <div className="text-xs tracking-[0.2em] text-primary font-semibold mb-2">CUSTOMER REVIEWS</div>
              <h2 className="text-3xl font-bold">What our customers say</h2>
            </div>
            <button onClick={openReviewModal} className="px-5 py-2.5 rounded-full bg-brand text-primary-foreground text-sm font-medium shadow-elegant hover:scale-[1.02] transition">
              Add Your Review
            </button>
          </div>
          {reviews.length === 0 ? (
            <div className="text-center text-muted-foreground py-12 text-sm">No reviews yet. Be the first to share your experience.</div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {reviews.map((r) => (
                <div key={r.id} className="glass rounded-xl p-5 text-left">
                  <div className="flex items-center gap-0.5 text-gold mb-2">
                    {Array.from({ length: r.rating || 5 }).map((_, i) => <Star key={i} className="w-3 h-3 fill-current" />)}
                  </div>
                  <p className="text-sm">{r.text}</p>
                  <div className="mt-3 text-xs text-muted-foreground truncate">{r.customer_name}</div>
                  <div className="mt-1 text-[10px] text-muted-foreground">{new Date(r.created_at).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ADD REVIEW MODAL */}
      {reviewModalOpen && (
        <div className="fixed inset-0 z-[60] bg-black/60 grid place-items-center p-4" onClick={() => setReviewModalOpen(false)}>
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-md shadow-elegant" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Add Your Review</h3>
              <button onClick={() => setReviewModalOpen(false)} className="text-muted-foreground hover:text-foreground">✕</button>
            </div>
            <div className="text-xs text-muted-foreground mb-3">Posting as <span className="font-medium text-foreground">{user?.email}</span></div>
            <textarea
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value.slice(0, 1000))}
              rows={5}
              placeholder="Write your review…"
              className="w-full bg-input rounded-lg px-3 py-2 text-sm border border-border focus:outline-none focus:ring-1 focus:ring-ring"
            />
            <div className="flex items-center justify-between mt-2">
              <div className="text-[11px] text-muted-foreground">{reviewText.length}/1000</div>
              <div className="flex gap-2">
                <button onClick={() => setReviewModalOpen(false)} className="px-4 py-2 rounded-full glass text-sm">Cancel</button>
                <button onClick={submitReview} disabled={submittingReview} className="px-5 py-2 rounded-full bg-brand text-primary-foreground text-sm disabled:opacity-50">
                  {submittingReview ? "Submitting…" : "Submit"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}


      {/* FOOTER */}
      <footer id="contact" className="border-t border-border py-12 px-6">
        <div className="max-w-7xl mx-auto grid md:grid-cols-4 gap-8 text-sm">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-brand grid place-items-center text-primary-foreground font-bold">N</div>
              <span className="font-display font-semibold">Nexa Services</span>
            </div>
            <p className="text-muted-foreground text-xs">Premium home services, delivered to your door.</p>
          </div>
          <div>
            <div className="font-semibold mb-3">Quick Links</div>
            <div className="space-y-1.5 text-muted-foreground">
              <div><a href="#home">Home</a></div>
              <div><a href="#services">Services</a></div>
              <div><a href="#track">Track Order</a></div>
            </div>
          </div>
          <div>
            <div className="font-semibold mb-3">Services</div>
            <div className="space-y-1.5 text-muted-foreground">
              {services.slice(0,4).map(s => <div key={s.id}>{s.name}</div>)}
            </div>
          </div>
          <div>
            <div className="font-semibold mb-3">Contact</div>
            <div className="space-y-1.5 text-muted-foreground">
              <div>📞 <a href={`tel:+${companyPhone}`} className="hover:text-foreground">+{companyPhone}</a></div>
              <div>24/7 Emergency Support</div>
            </div>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-8 pt-6 border-t border-border text-xs text-muted-foreground text-center">© 2026 Nexa Home Services. All rights reserved.</div>
      </footer>

      {/* FLOATING BUTTONS */}
      <div className="fixed bottom-6 right-6 flex flex-col gap-3 z-40">
        <a href={`https://wa.me/${companyPhone}`} target="_blank" rel="noreferrer" className="w-12 h-12 rounded-full bg-green-500 grid place-items-center shadow-elegant hover:scale-110 transition">
          <MessageCircle className="w-5 h-5 text-white" />
        </a>
        <a href={`tel:+${companyPhone}`} className="w-12 h-12 rounded-full bg-brand grid place-items-center shadow-elegant hover:scale-110 transition glow-ring">
          <Phone className="w-5 h-5 text-primary-foreground" />
        </a>
      </div>

      {bookingOpen && <BookingModal service={bookingOpen} onClose={() => setBookingOpen(null)} />}
    </div>
  );
}

function BookingModal({ service, onClose }: { service: any; onClose: () => void }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    customer_name: "", customer_phone: "", full_address: "", house_number: "", floor_room: "", landmark: "", notes: "",
    booking_date: new Date().toISOString().slice(0, 10), booking_slot: "9AM-12PM",
  });
  const [gps, setGps] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [confirmed, setConfirmed] = useState<{ order_id: string } | null>(null);

  // Prefill from profile + user metadata
  useEffect(() => {
    if (!user) return;
    const meta = (user.user_metadata ?? {}) as any;
    supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle().then(({ data }) => {
      setForm((f) => ({
        ...f,
        customer_name: f.customer_name || data?.full_name || meta.full_name || meta.name || (user.email?.split("@")[0] ?? ""),
        customer_phone: f.customer_phone || data?.phone || meta.phone || "",
      }));
    });
  }, [user]);

  const detect = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude, longitude } = pos.coords;
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
        const j = await res.json();
        const a = j.address || {};
        setGps({
          latitude, longitude,
          main_road: a.road, cross_road: a.neighbourhood, area: a.suburb || a.city_district,
          city: a.city || a.town || a.village, state: a.state, postal_code: a.postcode, country: a.country,
        });
      } catch {
        setGps({ latitude, longitude });
      }
    });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) { toast.error("Please log in to book."); return; }
    setLoading(true);
    const payload: any = {
      customer_id: user.id,
      customer_email: user.email ?? null,
      service_id: service.id, service_name: service.name,
      ...form, ...(gps ?? {}),
    };
    const { data, error } = await supabase.from("bookings").insert(payload).select("id, order_id, status").single();
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    const { dispatchWhatsApp, composeCustomerBooking, composeAdminAlert } = await import("@/lib/whatsapp-deeplink");
    const base = {
      order_id: data.order_id, service_name: service.name,
      customer_name: form.customer_name, customer_phone: form.customer_phone,
      booking_date: form.booking_date, booking_slot: form.booking_slot,
      full_address: form.full_address, latitude: gps?.latitude, longitude: gps?.longitude,
    };
    // Auto-open the Admin/Company WhatsApp first (never the customer's own number).
    await dispatchWhatsApp([
      { ...composeAdminAlert(base), booking_id: data.id },
      { ...composeCustomerBooking({ ...base, status: data.status }), booking_id: data.id },
    ]);
    toast.success(`Booked! Your Booking ID: ${data.order_id}`);
    setConfirmed({ order_id: data.order_id });
  };


  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm grid place-items-center p-4 overflow-y-auto">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-strong rounded-2xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-start mb-4">
          <div>
            <div className="text-xs text-muted-foreground">Book a service</div>
            <h3 className="text-xl font-bold">{service.name}</h3>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">✕</button>
        </div>
        {confirmed ? (
          <div className="text-center py-6 space-y-3">
            <div className="text-5xl">✅</div>
            <div className="text-lg font-semibold">Booking confirmed!</div>
            <div className="text-xs text-muted-foreground">Your Booking ID</div>
            <div className="font-mono text-xl tracking-wide">{confirmed.order_id}</div>
            <div className="text-xs text-muted-foreground">A WhatsApp confirmation has been sent to your phone.</div>
            <button onClick={onClose} className="mt-4 px-6 py-2 rounded-full bg-brand text-primary-foreground text-sm">Done</button>
          </div>
        ) : (
        <form onSubmit={submit} className="space-y-3 text-sm">
          {user && (
            <div className="text-[11px] bg-accent/40 rounded-lg p-2 text-muted-foreground">
              Booking as <span className="font-medium text-foreground">{user.email}</span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Full name" value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} className="px-3 py-2 rounded-lg bg-input outline-none" />
            <input required placeholder="Mobile number" value={form.customer_phone} onChange={(e) => setForm({ ...form, customer_phone: e.target.value })} className="px-3 py-2 rounded-lg bg-input outline-none" />
          </div>
          <input value={user?.email ?? ""} readOnly placeholder="Email" className="px-3 py-2 rounded-lg bg-input/60 outline-none w-full text-muted-foreground" />
          <textarea required placeholder="Full address" value={form.full_address} onChange={(e) => setForm({ ...form, full_address: e.target.value })} className="px-3 py-2 rounded-lg bg-input outline-none w-full" rows={2} />
          <div className="text-center text-xs text-muted-foreground">or</div>
          <button type="button" onClick={detect} className="w-full px-3 py-2 rounded-lg glass">📍 Use My Current Location</button>
          {gps && (
            <div className="text-xs bg-accent/40 rounded-lg p-3 space-y-0.5">
              <div className="font-semibold">Detected Location:</div>
              {gps.main_road && <div>Road: {gps.main_road}</div>}
              {gps.area && <div>Area: {gps.area}</div>}
              {gps.city && <div>{gps.city}, {gps.state} {gps.postal_code}</div>}
              <div className="text-muted-foreground">{gps.latitude?.toFixed(5)}, {gps.longitude?.toFixed(5)}</div>
            </div>
          )}
          <div className="grid grid-cols-3 gap-3">
            <input placeholder="House #" value={form.house_number} onChange={(e) => setForm({ ...form, house_number: e.target.value })} className="px-3 py-2 rounded-lg bg-input outline-none" />
            <input placeholder="Floor/Room" value={form.floor_room} onChange={(e) => setForm({ ...form, floor_room: e.target.value })} className="px-3 py-2 rounded-lg bg-input outline-none" />
            <input placeholder="Landmark" value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} className="px-3 py-2 rounded-lg bg-input outline-none" />
          </div>
          <textarea placeholder="Notes (optional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="px-3 py-2 rounded-lg bg-input outline-none w-full" rows={2} />
          <div className="grid grid-cols-2 gap-3">
            <input required type="date" value={form.booking_date} onChange={(e) => setForm({ ...form, booking_date: e.target.value })} className="px-3 py-2 rounded-lg bg-input outline-none" />
            <select required value={form.booking_slot} onChange={(e) => setForm({ ...form, booking_slot: e.target.value })} className="px-3 py-2 rounded-lg bg-input outline-none">
              <option value="9AM-12PM">9 AM – 12 PM</option>
              <option value="12PM-3PM">12 PM – 3 PM</option>
              <option value="3PM-6PM">3 PM – 6 PM</option>
            </select>
          </div>
          <button disabled={loading} className="w-full py-3 rounded-full bg-brand text-primary-foreground font-medium shadow-elegant disabled:opacity-50">
            {loading ? "Booking…" : "Confirm Booking"}
          </button>
        </form>
        )}
      </motion.div>
    </div>
  );
}
