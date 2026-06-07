
DROP POLICY IF EXISTS bsh_read ON public.booking_status_history;
CREATE POLICY bsh_owner_or_admin_read ON public.booking_status_history
  FOR SELECT TO authenticated
  USING (
    is_admin(auth.uid())
    OR EXISTS (SELECT 1 FROM public.bookings b WHERE b.id = booking_id AND b.customer_id = auth.uid())
  );

DROP POLICY IF EXISTS bookings_track_anon ON public.bookings;

CREATE OR REPLACE FUNCTION public.track_booking(_order_id text, _phone text)
RETURNS TABLE (
  id uuid, order_id text, service_name text, status booking_status,
  booking_date date, booking_slot booking_slot, eta text,
  technician_id uuid, created_at timestamptz, updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT b.id, b.order_id, b.service_name, b.status, b.booking_date, b.booking_slot,
         b.eta, b.technician_id, b.created_at, b.updated_at
  FROM public.bookings b
  WHERE b.order_id = _order_id AND b.customer_phone = _phone
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.track_booking(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_booking(text, text) TO anon, authenticated;

DROP POLICY IF EXISTS bookings_insert_anyone ON public.bookings;
CREATE POLICY bookings_insert_scoped ON public.bookings
  FOR INSERT TO anon, authenticated
  WITH CHECK (customer_id IS NULL OR customer_id = auth.uid());

DROP POLICY IF EXISTS logs_public_insert ON public.communication_logs;
CREATE POLICY logs_admin_insert ON public.communication_logs
  FOR INSERT TO authenticated
  WITH CHECK (is_admin(auth.uid()));

DROP POLICY IF EXISTS tech_read_auth ON public.technicians;

DROP POLICY IF EXISTS auth_upload_buckets ON storage.objects;

DROP POLICY IF EXISTS auth_upload_customer ON storage.objects;
CREATE POLICY auth_upload_customer ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'customer-uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS public_read_buckets ON storage.objects;
CREATE POLICY public_read_admin_buckets ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = ANY (ARRAY['service-images','technician-images','review-avatars']));

DROP POLICY IF EXISTS customer_uploads_owner_read ON storage.objects;
CREATE POLICY customer_uploads_owner_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'customer-uploads'
    AND ((storage.foldername(name))[1] = auth.uid()::text OR is_admin(auth.uid()))
  );

UPDATE storage.buckets SET public = false WHERE id = 'customer-uploads';

DO $$ BEGIN EXECUTE 'ALTER PUBLICATION supabase_realtime DROP TABLE public.bookings'; EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN EXECUTE 'ALTER PUBLICATION supabase_realtime DROP TABLE public.booking_status_history'; EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN EXECUTE 'ALTER PUBLICATION supabase_realtime DROP TABLE public.communication_logs'; EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN EXECUTE 'ALTER PUBLICATION supabase_realtime DROP TABLE public.reviews'; EXCEPTION WHEN OTHERS THEN NULL; END $$;

CREATE OR REPLACE FUNCTION public.generate_order_id()
RETURNS text
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RETURN 'NHS-' || EXTRACT(YEAR FROM now())::TEXT || '-' || nextval('public.booking_order_seq')::TEXT;
END;
$$;
