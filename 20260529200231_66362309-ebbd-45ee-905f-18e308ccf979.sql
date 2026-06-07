
-- ============ ENUMS ============
CREATE TYPE public.app_role AS ENUM ('super_admin','admin','technician','customer');
CREATE TYPE public.booking_status AS ENUM ('pending','confirmed','technician_assigned','technician_coming','work_started','work_in_progress','work_completed','cancelled');
CREATE TYPE public.tech_status AS ENUM ('free','on_work');
CREATE TYPE public.booking_slot AS ENUM ('9AM-12PM','12PM-3PM','3PM-6PM');

-- ============ PROFILES ============
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ============ ROLES ============
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- one-time bootstrap lock
CREATE TABLE public.system_flags (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb
);
GRANT SELECT ON public.system_flags TO authenticated;
GRANT ALL ON public.system_flags TO service_role;
ALTER TABLE public.system_flags ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role) $$;

CREATE OR REPLACE FUNCTION public.is_admin(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role IN ('admin','super_admin')) $$;

-- claim first super admin (one shot)
CREATE OR REPLACE FUNCTION public.claim_super_admin()
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  uid UUID := auth.uid();
  claimed BOOLEAN;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT (value->>'claimed')::boolean INTO claimed FROM public.system_flags WHERE key='super_admin_bootstrap';
  IF claimed IS TRUE THEN RAISE EXCEPTION 'Super admin already claimed'; END IF;
  INSERT INTO public.user_roles(user_id, role) VALUES (uid, 'super_admin') ON CONFLICT DO NOTHING;
  INSERT INTO public.user_roles(user_id, role) VALUES (uid, 'admin') ON CONFLICT DO NOTHING;
  INSERT INTO public.system_flags(key, value) VALUES ('super_admin_bootstrap', jsonb_build_object('claimed', true, 'user_id', uid))
    ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value;
  RETURN 'ok';
END;
$$;

-- transfer ownership
CREATE OR REPLACE FUNCTION public.transfer_super_admin(_to UUID)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE me UUID := auth.uid();
BEGIN
  IF NOT public.has_role(me,'super_admin') THEN RAISE EXCEPTION 'Only super admin'; END IF;
  INSERT INTO public.user_roles(user_id, role) VALUES (_to,'super_admin') ON CONFLICT DO NOTHING;
  INSERT INTO public.user_roles(user_id, role) VALUES (_to,'admin') ON CONFLICT DO NOTHING;
  DELETE FROM public.user_roles WHERE user_id=me AND role='super_admin';
  RETURN 'ok';
END;$$;

-- auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  INSERT INTO public.profiles(id, full_name, phone, avatar_url)
  VALUES (NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email,'@',1)),
    NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'avatar_url')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles(user_id, role) VALUES (NEW.id, 'customer') ON CONFLICT DO NOTHING;
  RETURN NEW;
END;$$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============ SERVICES ============
CREATE TABLE public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  base_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  icon TEXT,
  image_url TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.services TO anon, authenticated;
GRANT ALL ON public.services TO service_role;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

-- ============ TECHNICIANS ============
CREATE TABLE public.technicians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  service_id UUID REFERENCES public.services(id) ON DELETE SET NULL,
  status public.tech_status NOT NULL DEFAULT 'free',
  current_booking_id UUID,
  photo_url TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.technicians TO authenticated;
GRANT ALL ON public.technicians TO service_role;
ALTER TABLE public.technicians ENABLE ROW LEVEL SECURITY;

-- ============ BOOKINGS ============
CREATE SEQUENCE public.booking_order_seq START 1045;

CREATE OR REPLACE FUNCTION public.generate_order_id()
RETURNS TEXT LANGUAGE plpgsql AS $$
BEGIN
  RETURN 'NHS-' || EXTRACT(YEAR FROM now())::TEXT || '-' || nextval('public.booking_order_seq')::TEXT;
END;$$;

CREATE TABLE public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id TEXT NOT NULL UNIQUE DEFAULT public.generate_order_id(),
  customer_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  service_id UUID NOT NULL REFERENCES public.services(id),
  service_name TEXT NOT NULL,
  -- address
  full_address TEXT NOT NULL,
  house_number TEXT,
  floor_room TEXT,
  landmark TEXT,
  notes TEXT,
  -- gps detected
  main_road TEXT,
  cross_road TEXT,
  area TEXT,
  city TEXT,
  state TEXT,
  postal_code TEXT,
  country TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  -- schedule
  booking_date DATE NOT NULL,
  booking_slot public.booking_slot NOT NULL,
  -- workflow
  status public.booking_status NOT NULL DEFAULT 'pending',
  technician_id UUID REFERENCES public.technicians(id) ON DELETE SET NULL,
  eta TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.bookings TO authenticated;
GRANT SELECT, INSERT ON public.bookings TO anon;
GRANT ALL ON public.bookings TO service_role;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

-- status history
CREATE TABLE public.booking_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  status public.booking_status NOT NULL,
  note TEXT,
  changed_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.booking_status_history TO authenticated;
GRANT SELECT ON public.booking_status_history TO anon;
GRANT ALL ON public.booking_status_history TO service_role;
ALTER TABLE public.booking_status_history ENABLE ROW LEVEL SECURITY;

-- when status changes, log + update technician status
CREATE OR REPLACE FUNCTION public.on_booking_change()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  IF TG_OP='UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.booking_status_history(booking_id, status, changed_by) VALUES (NEW.id, NEW.status, auth.uid());
    IF NEW.status='work_completed' AND NEW.technician_id IS NOT NULL THEN
      UPDATE public.technicians SET status='free', current_booking_id=NULL WHERE id=NEW.technician_id;
    END IF;
  END IF;
  IF TG_OP='UPDATE' AND OLD.technician_id IS DISTINCT FROM NEW.technician_id AND NEW.technician_id IS NOT NULL THEN
    UPDATE public.technicians SET status='on_work', current_booking_id=NEW.id WHERE id=NEW.technician_id;
    IF OLD.technician_id IS NOT NULL THEN
      UPDATE public.technicians SET status='free', current_booking_id=NULL WHERE id=OLD.technician_id;
    END IF;
  END IF;
  RETURN NEW;
END;$$;
CREATE TRIGGER trg_booking_change BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.on_booking_change();

CREATE OR REPLACE FUNCTION public.on_booking_insert()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.booking_status_history(booking_id, status, changed_by) VALUES (NEW.id, NEW.status, NEW.customer_id);
  RETURN NEW;
END;$$;
CREATE TRIGGER trg_booking_insert AFTER INSERT ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.on_booking_insert();

-- ============ REVIEWS ============
CREATE TABLE public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  avatar_url TEXT,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  text TEXT NOT NULL,
  approved BOOLEAN NOT NULL DEFAULT false,
  verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.reviews TO anon, authenticated;
GRANT INSERT ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- ============ COMMUNICATION LOGS ============
CREATE TABLE public.communication_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  recipient TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'whatsapp',
  message_type TEXT NOT NULL,
  payload JSONB,
  status TEXT NOT NULL DEFAULT 'queued',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.communication_logs TO authenticated;
GRANT ALL ON public.communication_logs TO service_role;
ALTER TABLE public.communication_logs ENABLE ROW LEVEL SECURITY;

-- ============ RLS POLICIES ============
-- profiles
CREATE POLICY "profiles_self_read" ON public.profiles FOR SELECT TO authenticated USING (auth.uid()=id OR public.is_admin(auth.uid()));
CREATE POLICY "profiles_self_update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid()=id);
CREATE POLICY "profiles_self_insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid()=id);

-- user_roles
CREATE POLICY "roles_self_read" ON public.user_roles FOR SELECT TO authenticated USING (user_id=auth.uid() OR public.is_admin(auth.uid()));

-- system_flags
CREATE POLICY "flags_read" ON public.system_flags FOR SELECT TO authenticated USING (true);

-- services (public read; admin write via service role / admin policy)
CREATE POLICY "services_public_read" ON public.services FOR SELECT TO anon, authenticated USING (active=true OR public.is_admin(auth.uid()));
CREATE POLICY "services_admin_write" ON public.services FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- technicians (admins manage; authenticated read for assignments)
CREATE POLICY "tech_admin_all" ON public.technicians FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "tech_read_auth" ON public.technicians FOR SELECT TO authenticated USING (true);

-- bookings
CREATE POLICY "bookings_insert_anyone" ON public.bookings FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "bookings_self_read" ON public.bookings FOR SELECT TO authenticated USING (customer_id=auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "bookings_track_anon" ON public.bookings FOR SELECT TO anon USING (true); -- track by order_id (no PII enum filter in policy; OK for tracking)
CREATE POLICY "bookings_admin_update" ON public.bookings FOR UPDATE TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- status history
CREATE POLICY "bsh_read" ON public.booking_status_history FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "bsh_admin_write" ON public.booking_status_history FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));

-- reviews
CREATE POLICY "reviews_public_read" ON public.reviews FOR SELECT TO anon, authenticated USING (approved=true OR public.is_admin(auth.uid()));
CREATE POLICY "reviews_user_insert" ON public.reviews FOR INSERT TO authenticated WITH CHECK (customer_id=auth.uid());
CREATE POLICY "reviews_admin_all" ON public.reviews FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- comm logs
CREATE POLICY "logs_admin_read" ON public.communication_logs FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));

-- ============ REALTIME ============
ALTER PUBLICATION supabase_realtime ADD TABLE public.bookings;
ALTER PUBLICATION supabase_realtime ADD TABLE public.technicians;
ALTER PUBLICATION supabase_realtime ADD TABLE public.reviews;
ALTER PUBLICATION supabase_realtime ADD TABLE public.booking_status_history;

-- ============ STORAGE BUCKETS ============
INSERT INTO storage.buckets (id, name, public) VALUES
  ('service-images','service-images', true),
  ('technician-images','technician-images', true),
  ('review-avatars','review-avatars', true),
  ('customer-uploads','customer-uploads', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "public_read_buckets" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id IN ('service-images','technician-images','review-avatars','customer-uploads'));
CREATE POLICY "auth_upload_buckets" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id IN ('service-images','technician-images','review-avatars','customer-uploads'));
CREATE POLICY "admin_manage_buckets" ON storage.objects FOR ALL TO authenticated USING (bucket_id IN ('service-images','technician-images','review-avatars','customer-uploads') AND public.is_admin(auth.uid())) WITH CHECK (bucket_id IN ('service-images','technician-images','review-avatars','customer-uploads') AND public.is_admin(auth.uid()));

-- ============ SEED SERVICES ============
INSERT INTO public.services (name, slug, description, base_price, icon, sort_order) VALUES
  ('AC Repair','ac-repair','Expert AC installation, repair & deep cleaning by certified technicians.', 499, 'snowflake', 1),
  ('Electrician','electrician','Wiring, switches, fans, MCB, full home electrical service.', 299, 'zap', 2),
  ('Plumbing','plumbing','Leakages, taps, pipes, bathroom fitting & all plumbing work.', 349, 'droplet', 3),
  ('Cleaning','cleaning','Deep home cleaning, kitchen, bathroom & sofa shampooing.', 599, 'sparkles', 4),
  ('Painting','painting','Interior & exterior painting with premium finishes.', 1499, 'paintbrush', 5),
  ('Appliance Repair','appliance-repair','Washing machine, fridge, microwave & all appliance repair.', 399, 'wrench', 6);
