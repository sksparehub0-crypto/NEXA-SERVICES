
-- Realtime: full row data
ALTER TABLE public.bookings REPLICA IDENTITY FULL;
ALTER TABLE public.technicians REPLICA IDENTITY FULL;
ALTER TABLE public.services REPLICA IDENTITY FULL;
ALTER TABLE public.reviews REPLICA IDENTITY FULL;
ALTER TABLE public.communication_logs REPLICA IDENTITY FULL;
ALTER TABLE public.booking_status_history REPLICA IDENTITY FULL;

-- Add to realtime publication (idempotent)
DO $$
BEGIN
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.bookings; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.technicians; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.services; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.reviews; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.communication_logs; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.booking_status_history; EXCEPTION WHEN duplicate_object THEN NULL; END;
END$$;

-- Storage RLS: admins can upload/update/delete in service/technician/review buckets
CREATE POLICY "admin_upload_service_images" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id IN ('service-images','technician-images','review-avatars') AND public.is_admin(auth.uid()));
CREATE POLICY "admin_update_service_images" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id IN ('service-images','technician-images','review-avatars') AND public.is_admin(auth.uid()));
CREATE POLICY "admin_delete_service_images" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id IN ('service-images','technician-images','review-avatars') AND public.is_admin(auth.uid()));

-- Customer uploads (anyone authenticated can upload their own; public read since bucket is public)
CREATE POLICY "auth_upload_customer" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'customer-uploads');
