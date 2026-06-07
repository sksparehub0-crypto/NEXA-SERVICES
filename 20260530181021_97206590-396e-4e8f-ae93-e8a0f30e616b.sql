
-- Make trigger functions SECURITY DEFINER so they can insert into booking_status_history
-- regardless of the invoking role (anon for public bookings, authenticated for admin updates).

CREATE OR REPLACE FUNCTION public.on_booking_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  INSERT INTO public.booking_status_history(booking_id, status, changed_by)
  VALUES (NEW.id, NEW.status, NEW.customer_id)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.on_booking_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  NEW.updated_at := now();
  IF TG_OP='UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.booking_status_history(booking_id, status, changed_by)
    VALUES (NEW.id, NEW.status, auth.uid());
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
END;
$function$;

-- Ensure triggers exist (idempotent recreate)
DROP TRIGGER IF EXISTS trg_on_booking_insert ON public.bookings;
CREATE TRIGGER trg_on_booking_insert
AFTER INSERT ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.on_booking_insert();

DROP TRIGGER IF EXISTS trg_on_booking_change ON public.bookings;
CREATE TRIGGER trg_on_booking_change
BEFORE UPDATE ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.on_booking_change();

-- Prevent duplicate consecutive entries for same booking+status
CREATE UNIQUE INDEX IF NOT EXISTS booking_status_history_unique_initial
ON public.booking_status_history(booking_id, status)
WHERE status = 'pending';
