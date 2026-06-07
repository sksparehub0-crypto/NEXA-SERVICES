import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  const nav = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    if (mode === "signup") {
      const { error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: window.location.origin } });
      setLoading(false);
      if (error) toast.error(error.message); else { toast.success("Account created"); nav({ to: "/" }); }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setLoading(false);
      if (error) toast.error(error.message); else nav({ to: "/" });
    }
  };

  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) toast.error(String(r.error));
    else if (!r.redirected) nav({ to: "/" });
  };

  return (
    <div className="min-h-screen grid place-items-center bg-hero p-6">
      <div className="glass-strong rounded-2xl p-8 max-w-sm w-full shadow-elegant">
        <h1 className="text-2xl font-bold mb-1">{mode === "signin" ? "Welcome back" : "Create account"}</h1>
        <p className="text-sm text-muted-foreground mb-6">Nexa Home Services</p>
        <button onClick={google} className="w-full py-2.5 rounded-full glass mb-4 text-sm font-medium">Continue with Google</button>
        <div className="text-xs text-center text-muted-foreground mb-4">or</div>
        <form onSubmit={submit} className="space-y-3 text-sm">
          {mode === "signup" && <input required placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-input outline-none" />}
          <input required type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-input outline-none" />
          <input required type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-input outline-none" />
          <button disabled={loading} className="w-full py-2.5 rounded-full bg-brand text-primary-foreground font-medium">{loading ? "…" : mode === "signin" ? "Sign in" : "Sign up"}</button>
        </form>
        <button onClick={() => setMode(mode === "signin" ? "signup" : "signin")} className="w-full mt-4 text-xs text-muted-foreground hover:text-foreground">
          {mode === "signin" ? "Need an account? Sign up" : "Have an account? Sign in"}
        </button>
      </div>
    </div>
  );
}
