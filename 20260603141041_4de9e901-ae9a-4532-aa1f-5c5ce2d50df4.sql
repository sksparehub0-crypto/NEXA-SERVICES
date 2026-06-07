
-- Company phone numbers
CREATE TABLE public.company_phones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL,
  label TEXT,
  is_active BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX company_phones_one_active ON public.company_phones (is_active) WHERE is_active = true;

GRANT SELECT ON public.company_phones TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.company_phones TO authenticated;
GRANT ALL ON public.company_phones TO service_role;

ALTER TABLE public.company_phones ENABLE ROW LEVEL SECURITY;

CREATE POLICY cp_public_read ON public.company_phones FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY cp_admin_write ON public.company_phones FOR ALL TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- Seed default from existing hardcoded number
INSERT INTO public.company_phones (phone, label, is_active) VALUES ('918748984215', 'Primary', true);

-- Ensure only completed-booking customers can submit reviews
CREATE OR REPLACE FUNCTION public.enforce_review_eligibility()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.customer_id IS NULL THEN
    RAISE EXCEPTION 'Login required to submit a review';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.customer_id = NEW.customer_id AND b.status = 'work_completed'
  ) THEN
    RAISE EXCEPTION 'You can submit a review only after a completed booking';
  END IF;
  NEW.approved := false;
  NEW.verified := true;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS reviews_eligibility ON public.reviews;
CREATE TRIGGER reviews_eligibility BEFORE INSERT ON public.reviews
FOR EACH ROW EXECUTE FUNCTION public.enforce_review_eligibility();
