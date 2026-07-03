
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- ============= lead_appointments =============
CREATE TABLE public.lead_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  lead_id uuid NOT NULL,
  scheduled_at timestamptz NOT NULL,
  title text NOT NULL DEFAULT 'Visita agendada',
  location text,
  notes text,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','confirmed','done','cancelled')),
  reminder_24h_sent boolean NOT NULL DEFAULT false,
  reminder_2h_sent  boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX lead_appointments_tenant_sched_idx ON public.lead_appointments(tenant_id, scheduled_at);
CREATE INDEX lead_appointments_lead_idx ON public.lead_appointments(lead_id);
CREATE INDEX lead_appointments_reminders_idx ON public.lead_appointments(scheduled_at)
  WHERE status = 'scheduled' AND (reminder_24h_sent = false OR reminder_2h_sent = false);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.lead_appointments TO authenticated;
GRANT ALL ON public.lead_appointments TO service_role;
ALTER TABLE public.lead_appointments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tenant members can view lead_appointments"
  ON public.lead_appointments FOR SELECT TO authenticated
  USING (
    (tenant_id = ANY (get_user_tenant_ids(auth.uid())))
    AND (
      is_tenant_admin_or_manager(auth.uid(), tenant_id)
      OR EXISTS (
        SELECT 1 FROM public.leads l
        WHERE l.id = lead_appointments.lead_id
          AND (l.assigned_to = auth.uid() OR l.assigned_to IS NULL)
      )
    )
  );

CREATE POLICY "Tenant members can create lead_appointments"
  ON public.lead_appointments FOR INSERT TO authenticated
  WITH CHECK (tenant_id = ANY (get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant members can update lead_appointments"
  ON public.lead_appointments FOR UPDATE TO authenticated
  USING (tenant_id = ANY (get_user_tenant_ids(auth.uid())));

CREATE POLICY "Tenant admin/manager can delete lead_appointments"
  ON public.lead_appointments FOR DELETE TO authenticated
  USING (is_tenant_admin_or_manager(auth.uid(), tenant_id));

CREATE POLICY "Platform admin full access lead_appointments"
  ON public.lead_appointments FOR ALL TO authenticated
  USING (is_platform_admin(auth.uid()));

CREATE TRIGGER update_lead_appointments_updated_at
  BEFORE UPDATE ON public.lead_appointments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============= webhook_outbox =============
CREATE TABLE public.webhook_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  event text NOT NULL,
  payload jsonb NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  dispatched_at timestamptz,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX webhook_outbox_pending_idx ON public.webhook_outbox(next_attempt_at)
  WHERE dispatched_at IS NULL;

GRANT ALL ON public.webhook_outbox TO service_role;
ALTER TABLE public.webhook_outbox ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Platform admin full access webhook_outbox"
  ON public.webhook_outbox FOR ALL TO authenticated
  USING (is_platform_admin(auth.uid()));

-- ============= trigger: stage change on leads -> webhook_outbox =============
CREATE OR REPLACE FUNCTION public.enqueue_lead_stage_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pipeline_name text;
  v_new_stage_name text;
  v_prev_stage_name text;
BEGIN
  IF NEW.stage_id IS DISTINCT FROM OLD.stage_id
     OR NEW.pipeline_id IS DISTINCT FROM OLD.pipeline_id
     OR NEW.stage IS DISTINCT FROM OLD.stage
  THEN
    SELECT p.name INTO v_pipeline_name FROM public.pipelines p WHERE p.id = NEW.pipeline_id;
    SELECT ps.name INTO v_new_stage_name FROM public.pipeline_stages ps WHERE ps.id = NEW.stage_id;
    SELECT ps.name INTO v_prev_stage_name FROM public.pipeline_stages ps WHERE ps.id = OLD.stage_id;

    INSERT INTO public.webhook_outbox (tenant_id, event, payload)
    VALUES (
      NEW.tenant_id,
      'lead.stage_changed',
      jsonb_build_object(
        'tenant_id', NEW.tenant_id,
        'lead_id', NEW.id,
        'lead_name', NEW.name,
        'lead_phone', NEW.phone,
        'pipeline_id', NEW.pipeline_id,
        'pipeline_name', v_pipeline_name,
        'stage_id', NEW.stage_id,
        'stage_name', COALESCE(v_new_stage_name, NEW.stage),
        'previous_stage_id', OLD.stage_id,
        'previous_stage_name', COALESCE(v_prev_stage_name, OLD.stage),
        'changed_at', now(),
        'changed_by', auth.uid()
      )
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER leads_stage_change_outbox
  AFTER UPDATE ON public.leads
  FOR EACH ROW
  EXECUTE FUNCTION public.enqueue_lead_stage_change();
