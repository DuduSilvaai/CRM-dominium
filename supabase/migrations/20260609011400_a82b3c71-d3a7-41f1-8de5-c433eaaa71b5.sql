
CREATE OR REPLACE FUNCTION public.enqueue_lead_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.tenant_id IS NOT NULL THEN
    INSERT INTO public.webhook_outbox (tenant_id, event, payload, next_attempt_at)
    VALUES (
      NEW.tenant_id,
      'lead.created',
      jsonb_build_object(
        'id', NEW.id,
        'name', NEW.name,
        'phone', NEW.phone,
        'email', NEW.email,
        'source', NEW.source,
        'stage', NEW.stage,
        'pipeline_id', NEW.pipeline_id,
        'assigned_to', NEW.assigned_to,
        'created_by', NEW.created_by,
        'created_at', NEW.created_at
      ),
      now()
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enqueue_lead_created ON public.leads;
CREATE TRIGGER trg_enqueue_lead_created
AFTER INSERT ON public.leads
FOR EACH ROW EXECUTE FUNCTION public.enqueue_lead_created();

CREATE OR REPLACE FUNCTION public.enqueue_user_updated()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_changes jsonb := '{}'::jsonb;
BEGIN
  IF NEW.full_name IS DISTINCT FROM OLD.full_name THEN
    v_changes := v_changes || jsonb_build_object('full_name', jsonb_build_object('old', OLD.full_name, 'new', NEW.full_name));
  END IF;
  IF NEW.phone IS DISTINCT FROM OLD.phone THEN
    v_changes := v_changes || jsonb_build_object('phone', jsonb_build_object('old', OLD.phone, 'new', NEW.phone));
  END IF;
  IF NEW.email IS DISTINCT FROM OLD.email THEN
    v_changes := v_changes || jsonb_build_object('email', jsonb_build_object('old', OLD.email, 'new', NEW.email));
  END IF;
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    v_changes := v_changes || jsonb_build_object('role', jsonb_build_object('old', OLD.role, 'new', NEW.role));
  END IF;
  IF NEW.is_approved IS DISTINCT FROM OLD.is_approved THEN
    v_changes := v_changes || jsonb_build_object('is_approved', jsonb_build_object('old', OLD.is_approved, 'new', NEW.is_approved));
  END IF;

  IF v_changes = '{}'::jsonb THEN
    RETURN NEW;
  END IF;

  FOR v_tenant IN
    SELECT tenant_id FROM public.tenant_members
    WHERE user_id = NEW.id AND is_active = true
  LOOP
    INSERT INTO public.webhook_outbox (tenant_id, event, payload, next_attempt_at)
    VALUES (
      v_tenant,
      'user.updated',
      jsonb_build_object(
        'user_uid', NEW.id,
        'full_name', NEW.full_name,
        'email', NEW.email,
        'phone', NEW.phone,
        'role', NEW.role,
        'is_approved', NEW.is_approved,
        'changes', v_changes,
        'updated_at', now()
      ),
      now()
    );
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enqueue_user_updated ON public.profiles;
CREATE TRIGGER trg_enqueue_user_updated
AFTER UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.enqueue_user_updated();
