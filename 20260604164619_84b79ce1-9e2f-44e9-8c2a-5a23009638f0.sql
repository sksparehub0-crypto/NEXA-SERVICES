
-- 1. Reviews: restrict public read to approved only; hide email from anon
DROP POLICY IF EXISTS reviews_public_read ON public.reviews;
CREATE POLICY reviews_public_read ON public.reviews
  FOR SELECT TO anon, authenticated
  USING (approved = true OR is_admin(auth.uid()));

REVOKE SELECT ON public.reviews FROM anon;
GRANT SELECT (id, customer_id, customer_name, rating, text, avatar_url, approved, verified, created_at) ON public.reviews TO anon;

-- 2. Remove sensitive tables from realtime publication
ALTER PUBLICATION supabase_realtime DROP TABLE public.bookings;
ALTER PUBLICATION supabase_realtime DROP TABLE public.technicians;

-- 3. System flags: restrict to admins only
DROP POLICY IF EXISTS flags_read ON public.system_flags;
CREATE POLICY flags_admin_read ON public.system_flags
  FOR SELECT TO authenticated
  USING (is_admin(auth.uid()));
