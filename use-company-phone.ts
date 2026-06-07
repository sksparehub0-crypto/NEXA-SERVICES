import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type CompanyPhone = { id: string; phone: string; label: string | null; is_active: boolean; created_at: string };

const FALLBACK = "918748984215";

/** Returns the currently active company phone (E.164 digits, no +). */
export function useActiveCompanyPhone(): string {
  const [phone, setPhone] = useState<string>(FALLBACK);
  useEffect(() => {
    const load = () =>
      supabase.from("company_phones").select("phone").eq("is_active", true).maybeSingle()
        .then(({ data }) => { if (data?.phone) setPhone(data.phone); });
    load();
    const ch = supabase.channel("company-phones-active")
      .on("postgres_changes", { event: "*", schema: "public", table: "company_phones" }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);
  return phone;
}

export function useCompanyPhones() {
  const [items, setItems] = useState<CompanyPhone[]>([]);
  const load = async () => {
    const { data } = await supabase.from("company_phones").select("*").order("created_at");
    setItems((data as CompanyPhone[]) ?? []);
  };
  useEffect(() => {
    load();
    const ch = supabase.channel("company-phones-all")
      .on("postgres_changes", { event: "*", schema: "public", table: "company_phones" }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);
  return { items, reload: load };
}
