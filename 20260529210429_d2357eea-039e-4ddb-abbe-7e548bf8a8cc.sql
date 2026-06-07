CREATE POLICY logs_public_insert ON public.communication_logs FOR INSERT TO anon, authenticated WITH CHECK (channel = 'whatsapp');
GRANT INSERT ON public.communication_logs TO anon, authenticated;