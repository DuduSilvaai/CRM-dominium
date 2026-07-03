CREATE OR REPLACE FUNCTION public.get_dashboard_stats(
  p_tenant_id uuid,
  p_corretor_id uuid DEFAULT NULL::uuid,
  p_source text DEFAULT NULL::text,
  p_status text DEFAULT NULL::text,
  p_stage text DEFAULT NULL::text,
  p_start_date timestamp with time zone DEFAULT NULL::timestamp with time zone,
  p_end_date timestamp with time zone DEFAULT NULL::timestamp with time zone,
  p_include_unassigned boolean DEFAULT false,
  p_property_type text DEFAULT NULL::text
)
RETURNS TABLE(new_leads bigint, active_leads bigint, won_leads bigint, lost_leads bigint, total_vgv numeric)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_one_day_ago timestamptz := now() - interval '1 day';
BEGIN
  RETURN QUERY
  SELECT
    COUNT(*) FILTER (
      WHERE l.created_at >= v_one_day_ago
      AND (p_status IS NULL OR l.status = p_status)
    )::bigint AS new_leads,
    COUNT(*) FILTER (WHERE l.status = 'active' AND (p_status IS NULL OR l.status = p_status))::bigint AS active_leads,
    COUNT(*) FILTER (WHERE l.status = 'won' AND (p_status IS NULL OR l.status = p_status))::bigint AS won_leads,
    COUNT(*) FILTER (WHERE l.status = 'lost' AND (p_status IS NULL OR l.status = p_status))::bigint AS lost_leads,
    COALESCE(SUM(l.deal_value) FILTER (
      WHERE l.status = 'won'
      AND l.deal_value IS NOT NULL
      AND (p_start_date IS NULL OR COALESCE(l.closed_at, l.updated_at) >= p_start_date)
      AND (p_end_date IS NULL OR COALESCE(l.closed_at, l.updated_at) <= p_end_date)
    ), 0)::numeric AS total_vgv
  FROM public.leads l
  WHERE l.tenant_id = p_tenant_id
    AND (p_source IS NULL OR l.source = p_source)
    AND (p_stage IS NULL OR l.stage = p_stage)
    AND (p_property_type IS NULL OR l.property_type = p_property_type)
    AND (
      p_corretor_id IS NULL
      OR l.assigned_to = p_corretor_id
      OR (p_include_unassigned AND l.assigned_to IS NULL)
    )
    AND (p_start_date IS NULL OR l.created_at >= p_start_date)
    AND (p_end_date IS NULL OR l.created_at <= p_end_date);
END;
$function$;