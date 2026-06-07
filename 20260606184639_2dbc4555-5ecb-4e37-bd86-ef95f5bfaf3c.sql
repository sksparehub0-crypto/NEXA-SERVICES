
-- 1. REVIEWS: hide customer_email from anon, force moderation defaults on insert
REVOKE SELECT ON public.reviews FROM anon;
GRANT SELECT (id, customer_id, customer_name, avatar_url, rating, text, verified, approved, created_at)
  ON public.reviews TO anon;

DROP POLICY IF EXISTS reviews_user_insert ON public.reviews;
CREATE POLICY reviews_user_insert ON public.reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    customer_id = auth.uid()
    AND approved = false
    AND verified = false
    AND (customer_email IS NULL OR customer_email = (auth.jwt() ->> 'email'))
  );

-- 2. BOOKINGS: require authentication
DROP POLICY IF EXISTS bookings_insert_scoped ON public.bookings;
CREATE POLICY bookings_insert_auth ON public.bookings
  FOR INSERT TO authenticated
  WITH CHECK (customer_id = auth.uid());

-- 3. STORAGE: owners can update/delete their own files in customer-uploads
DROP POLICY IF EXISTS "customer_uploads_owner_update" ON storage.objects;
DROP POLICY IF EXISTS "customer_uploads_owner_delete" ON storage.objects;

CREATE POLICY "customer_uploads_owner_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'customer-uploads' AND owner = auth.uid())
  WITH CHECK (bucket_id = 'customer-uploads' AND owner = auth.uid());

CREATE POLICY "customer_uploads_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'customer-uploads' AND owner = auth.uid());

-- 4. REALTIME: only allow subscriptions to user-scoped topics
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS realtime_user_topic_read ON realtime.messages;
CREATE POLICY realtime_user_topic_read ON realtime.messages
  FOR SELECT TO authenticated
  USING (
    realtime.topic() LIKE ('user:' || auth.uid()::text || ':%')
    OR realtime.topic() LIKE ('my-bookings-' || auth.uid()::text)
    OR public.is_admin(auth.uid())
  );
