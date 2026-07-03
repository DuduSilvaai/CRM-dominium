CREATE OR REPLACE FUNCTION public.enqueue_lead_created()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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
        'stage_id', NEW.stage_id,
        'assigned_to', NEW.assigned_to,
        'created_at', NEW.created_at
      ),
      now()
    );
  END IF;
  RETURN NEW;
END;
$function$;