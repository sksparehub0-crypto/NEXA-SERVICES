ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.reviews ALTER COLUMN approved SET DEFAULT false;
ALTER TABLE public.reviews ALTER COLUMN verified SET DEFAULT false;

CREATE OR REPLACE FUNCTION public.enforce_review_eligibility()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  current_user_id uuid := auth.uid();
  current_user_email text := auth.jwt() ->> 'email';
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Login required to submit a review';
  END IF;

  NEW.customer_id := current_user_id;
  NEW.customer_email := current_user_email;
  NEW.approved := false;
  NEW.verified := false;

  IF NEW.customer_name IS NULL OR length(trim(NEW.customer_name)) = 0 THEN
    NEW.customer_name := COALESCE(NULLIF(split_part(current_user_email, '@', 1), ''), 'Customer');
  END IF;

  IF NEW.rating IS NULL OR NEW.rating < 1 OR NEW.rating > 5 THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5';
  END IF;

  IF NEW.text IS NULL OR length(trim(NEW.text)) < 3 THEN
    RAISE EXCEPTION 'Please write your review';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.bookings b
    WHERE b.customer_id = current_user_id
      AND b.status = 'work_completed'
  ) THEN
    RAISE EXCEPTION 'You can submit a review only after a completed booking';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS reviews_eligibility ON public.reviews;
CREATE TRIGGER reviews_eligibility
BEFORE INSERT ON public.reviews
FOR EACH ROW
EXECUTE FUNCTION public.enforce_review_eligibility();

DROP POLICY IF EXISTS reviews_admin_all ON public.reviews;
DROP POLICY IF EXISTS reviews_public_read ON public.reviews;
DROP POLICY IF EXISTS reviews_user_insert ON public.reviews;
DROP POLICY IF EXISTS reviews_public_read_approved ON public.reviews;
DROP POLICY IF EXISTS reviews_user_read_own ON public.reviews;
DROP POLICY IF EXISTS reviews_admin_read_all ON public.reviews;
DROP POLICY IF EXISTS reviews_user_insert_own ON public.reviews;
DROP POLICY IF EXISTS reviews_admin_update_status ON public.reviews;
DROP POLICY IF EXISTS reviews_admin_delete ON public.reviews;

REVOKE ALL ON TABLE public.reviews FROM anon;
REVOKE ALL ON TABLE public.reviews FROM authenticated;

GRANT SELECT (id, customer_name, avatar_url, rating, text, approved, verified, created_at)
ON public.reviews TO anon;

GRANT SELECT (id, customer_id, customer_name, avatar_url, rating, text, approved, verified, created_at),
      INSERT (customer_name, avatar_url, rating, text),
      UPDATE (approved, verified),
      DELETE
ON public.reviews TO authenticated;

GRANT ALL ON TABLE public.reviews TO service_role;

CREATE POLICY reviews_public_read_approved
ON public.reviews
FOR SELECT
TO anon, authenticated
USING (approved = true);

CREATE POLICY reviews_user_read_own
ON public.reviews
FOR SELECT
TO authenticated
USING (customer_id = auth.uid());

CREATE POLICY reviews_admin_read_all
ON public.reviews
FOR SELECT
TO authenticated
USING (public.is_admin(auth.uid()));

CREATE POLICY reviews_user_insert_own
ON public.reviews
FOR INSERT
TO authenticated
WITH CHECK (
  customer_id = auth.uid()
  AND approved = false
  AND verified = false
  AND (customer_email IS NULL OR customer_email = (auth.jwt() ->> 'email'))
);

CREATE POLICY reviews_admin_update_status
ON public.reviews
FOR UPDATE
TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY reviews_admin_delete
ON public.reviews
FOR DELETE
TO authenticated
USING (public.is_admin(auth.uid()));