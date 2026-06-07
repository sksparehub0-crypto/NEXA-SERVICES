
-- Add customer_email column for displaying reviewer email
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS customer_email TEXT;

-- Remove the eligibility trigger so any logged-in user can submit a review
DROP TRIGGER IF EXISTS enforce_review_eligibility_trg ON public.reviews;
DROP TRIGGER IF EXISTS trg_enforce_review_eligibility ON public.reviews;
DROP TRIGGER IF EXISTS enforce_review_eligibility ON public.reviews;

-- Auto-approve so reviews display immediately
ALTER TABLE public.reviews ALTER COLUMN approved SET DEFAULT true;

-- Allow public to read all reviews
DROP POLICY IF EXISTS reviews_public_read ON public.reviews;
CREATE POLICY reviews_public_read ON public.reviews FOR SELECT TO anon, authenticated USING (true);
