
-- Add customer email + enable admin delete
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS customer_email text;

CREATE POLICY "bookings_admin_delete" ON public.bookings
  FOR DELETE TO authenticated
  USING (is_admin(auth.uid()));
